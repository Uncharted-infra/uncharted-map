import { test } from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { getWorkEmailFeedback, isValidWorkEmail } from "../src/lib/data/design-kit-validation.mjs";
import { createMotionPreferenceStore, getMotionPolicy } from "../src/lib/data/design-kit-motion.mjs";

test("mounted motion preference changes update the policy and unsubscribe cleanly", () => {
  const listeners = new Set();
  const query = {
    matches: false,
    addEventListener: (event, callback) => { assert.equal(event, "change"); listeners.add(callback); },
    removeEventListener: (event, callback) => { assert.equal(event, "change"); listeners.delete(callback); },
  };
  const store = createMotionPreferenceStore(value => { assert.equal(value, "(prefers-reduced-motion: reduce)"); return query; });
  assert.equal(store.getServerSnapshot(), null);
  const changes = [];
  const unsubscribe = store.subscribe(() => changes.push(getMotionPolicy(store.getSnapshot(), true, "list")));
  for (const matches of [true, false, true]) {
    query.matches = matches;
    for (const listener of listeners) listener();
  }
  assert.deepEqual(changes, [{ enabled: false, duration: 0 }, { enabled: true, duration: 0.18 }, { enabled: false, duration: 0 }]);
  unsubscribe();
  assert.equal(listeners.size, 0);
  const unavailable = createMotionPreferenceStore(undefined);
  assert.equal(unavailable.getSnapshot(), null);
  assert.doesNotThrow(() => unavailable.subscribe(() => {})());
});

test("motion stays static until features and an explicit no-preference are available", () => {
  for (const kind of ["control", "panel", "list"]) {
    for (const reducedMotion of [true, null]) {
      for (const ready of [true, false]) {
        assert.deepEqual(getMotionPolicy(reducedMotion, ready, kind), { enabled: false, duration: 0 });
      }
    }
    assert.deepEqual(getMotionPolicy(false, false, kind), { enabled: false, duration: 0 });
  }
  assert.deepEqual(getMotionPolicy(false, true, "control"), { enabled: true, duration: 0.12 });
  assert.deepEqual(getMotionPolicy(false, true, "panel"), { enabled: true, duration: 0.16 });
  assert.deepEqual(getMotionPolicy(false, true, "list"), { enabled: true, duration: 0.18 });
});

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await readFile(resolve(root, "shared-kit.manifest.json"), "utf8"));
const run = (base, ...args) => spawnSync(process.execPath, [resolve(base, "scripts/check-shared-kit.mjs"), ...args], { encoding: "utf8" });

test("MotionList keeps explicit list semantics, labels and native items without markers", async t => {
  const fixture = await mkdtemp(resolve(tmpdir(), "uncharted-motion-markup-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  await symlink(resolve(root, "node_modules"), resolve(fixture, "node_modules"), "junction");
  await writeFile(resolve(fixture, "shared-kit.css"), "");
  // Compile the real component and helpers for Node SSR; CSS has no server-side effect.
  for (const [source, output] of [
    ["src/lib/utils.ts", "utils.cjs"],
    ["src/lib/data/design-kit-motion.mjs", "policy.cjs"],
    ["src/components/shared-kit/motion.tsx", "motion.cjs"],
  ]) {
    const { outputText } = ts.transpileModule(await readFile(resolve(root, source), "utf8"), {
      fileName: source.replace(/\.mjs$/, ".ts"),
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    });
    await writeFile(resolve(fixture, output), outputText
      .replaceAll('require("@/lib/utils")', 'require("./utils.cjs")')
      .replaceAll('require("@/lib/data/design-kit-motion.mjs")', 'require("./policy.cjs")'));
  }
  const { MotionList } = createRequire(import.meta.url)(resolve(fixture, "motion.cjs"));
  for (const [label, names] of [
    ["Cart specimen", ["Vanilla", "Chocolate"]],
    ["Pickup specimen", ["Order 101"]],
    ["Empty cart", []],
  ]) {
    const items = names.map((content, index) => ({ id: String(index), content }));
    const html = renderToStaticMarkup(createElement(MotionList, { label, items }));
    assert.match(html, /<ul\b[^>]*\brole="list"[^>]*>/, label + " must retain list semantics in Safari");
    assert.ok(html.includes('aria-label="' + label + '"'), "the accessible label is preserved");
    assert.equal((html.match(/<li\b/g) ?? []).length, items.length, "each item remains a native list item");
    for (const name of names) assert.ok(html.includes(name), "item content is preserved");
  }
});

test("the shared kit verifies the real source and both exported contracts agree", async () => {
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(await readFile(resolve(root, "design.md"), "utf8"), await readFile(resolve(root, "public/design-system/design.md"), "utf8"));
});

test("the build guard rejects local drift and mismatched peer source", async t => {
  const fixture = await mkdtemp(resolve(tmpdir(), "uncharted-kit-test-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  const peers = [resolve(fixture, "site"), resolve(fixture, "map")];
  for (const peer of peers) for (const file of [...Object.keys(manifest.files), "shared-kit.manifest.json"]) {
    await mkdir(dirname(resolve(peer, file)), { recursive: true });
    await writeFile(resolve(peer, file), await readFile(resolve(root, file)));
  }
  assert.equal(run(peers[0], "--peer", peers[1]).status, 0);
  await writeFile(resolve(peers[1], "src/components/ui/button.tsx"), "unreviewed component drift\n");
  const local = run(peers[1]);
  assert.notEqual(local.status, 0);
  assert.match(local.stderr, /Shared kit drift detected/);
  const crossApp = run(peers[0], "--peer", peers[1]);
  assert.notEqual(crossApp.status, 0);
  assert.match(crossApp.stderr, /Peer differs: src\/components\/ui\/button.tsx/);
});

test("contract copies must agree before verification or regeneration", async t => {
  for (const changedCopy of ["design.md", "public/design-system/design.md"]) {
    const fixture = await mkdtemp(resolve(tmpdir(), "uncharted-contract-test-"));
    t.after(() => rm(fixture, { recursive: true, force: true }));
    for (const file of [...Object.keys(manifest.files), "shared-kit.manifest.json"]) {
      await mkdir(dirname(resolve(fixture, file)), { recursive: true });
      await writeFile(resolve(fixture, file), await readFile(resolve(root, file)));
    }
    const manifestPath = resolve(fixture, "shared-kit.manifest.json");
    const originalManifest = await readFile(manifestPath, "utf8");
    const divergent = "A deliberately divergent design contract.\n";
    await writeFile(resolve(fixture, changedCopy), divergent);

    const regenerated = run(fixture, "--write");
    assert.notEqual(regenerated.status, 0, changedCopy + " must not be blessed by --write");
    assert.match(regenerated.stderr, /Design contract copies differ/);
    assert.equal(await readFile(manifestPath, "utf8"), originalManifest, "failed regeneration must leave the manifest untouched");
    const verified = run(fixture);
    assert.notEqual(verified.status, 0);
    assert.match(verified.stderr, /Design contract copies differ/);

    const forged = JSON.parse(originalManifest);
    forged.files[changedCopy] = createHash("sha256").update(divergent).digest("hex");
    const forgedManifest = JSON.stringify(forged, null, 2) + "\n";
    await writeFile(manifestPath, forgedManifest);
    const forgedVerification = run(fixture);
    assert.notEqual(forgedVerification.status, 0, "matching recorded hashes cannot bypass the copy invariant");
    assert.match(forgedVerification.stderr, /Design contract copies differ/);
    assert.notEqual(run(fixture, "--write").status, 0);
    assert.equal(await readFile(manifestPath, "utf8"), forgedManifest);

    const otherCopy = changedCopy === "design.md" ? "public/design-system/design.md" : "design.md";
    await writeFile(resolve(fixture, otherCopy), divergent);
    const synchronized = run(fixture, "--write");
    assert.equal(synchronized.status, 0, synchronized.stderr);
    assert.equal(run(fixture).status, 0, "matching copies can still be intentionally regenerated");
  }
});

test("gallery work email rejects malformed addresses", () => {
  for (const email of [
    "", "owner@.com", "@example.com", "owner@example", "owner@@example.com",
    "owner@example.com@other.com", "owner@example..com", "owner@-example.com",
    "owner@example-.com", "own er@example.com", "owner@ example.com", null, undefined, 42,
  ]) {
    assert.equal(isValidWorkEmail(email), false, String(email));
  }
});

test("gallery work email accepts ordinary addresses and surrounding whitespace", () => {
  for (const email of [
    "owner@example.com", "owner+pickup@shop.example.co.uk", "Owner.Name@Example.COM",
    "  owner@example.com  ",
  ]) {
    assert.equal(isValidWorkEmail(email), true, email);
  }
});

test("gallery work email accepts ampersands without accepting empty domain labels", () => {
  assert.equal(isValidWorkEmail("ops&sales@example.com"), true);
  assert.equal(isValidWorkEmail("owner@.com"), false);
});

test("gallery work email accepts punycode top-level domains", () => {
  assert.equal(isValidWorkEmail("owner@example.xn--p1ai"), true);
});

test("gallery email feedback clears success on invalid resubmission and recovers", () => {
  for (const email of ["owner@example.com", "ops&sales@example.com", "owner@example.xn--p1ai"]) {
    let feedback = { error: "", toast: "" };
    const submit = value => { feedback = { ...feedback, ...getWorkEmailFeedback(value) }; };

    submit(email);
    assert.equal(feedback.error, "");
    assert.match(feedback.toast, /Demo form accepted/);

    submit("owner@.com");
    assert.match(feedback.error, /Enter a valid email/);
    assert.equal(feedback.toast, "", "invalid resubmission must remove the prior success");

    submit(email);
    assert.equal(feedback.error, "", "a corrected submission must remove the prior error");
    assert.match(feedback.toast, /Demo form accepted/);
  }
});

test("gallery email syntax covers every review round in validation and feedback", () => {
  for (const [email, accepted] of [
    [".owner@example.com", false],
    ["owner.@example.com", false],
    ["ops..sales@example.com", false],
    ["owner@.com", false],
    ["ops&sales@example.com", true],
    ["owner@example.xn--p1ai", true],
  ]) {
    assert.equal(isValidWorkEmail(email), accepted, email);
    const feedback = getWorkEmailFeedback(email);
    assert.equal(feedback.error === "", accepted, email);
    assert.equal(feedback.toast !== "", accepted, email);
  }
});

test("gallery email grammar accepts mailbox punctuation and rejects malformed atoms and DNS labels", () => {
  for (const email of [
    "o'connor@example.com",
    "ops!#$%&'*+-/=?^_`{|}~.sales&support@example.com",
    "2-owner@7-shop.example",
    "ops&sales@xn--bcher-kva.example.xn--p1ai",
  ]) {
    assert.equal(isValidWorkEmail(email), true, email);
  }
  for (const email of [
    ".@example.com", "ops...sales@example.com", "owner@example.com.",
    "owner@sub..example.com", "owner@under_score.example", "owner@bad#label.example",
    "owner@example.com,other@example.com", "<owner@example.com>",
    "ops\n.sales@example.com", "owner@ex\n.ample.com", "owner@exam\rple.com",
    "ops" + String.fromCharCode(0) + "sales@example.com",
  ]) {
    assert.equal(isValidWorkEmail(email), false, email);
  }
});

test("gallery email grammar enforces SMTP mailbox and DNS label size boundaries", () => {
  const local64 = "o".repeat(64);
  const label63 = "s".repeat(63);
  const mailbox254 = local64 + "@" + ["a".repeat(63), "b".repeat(63), "c".repeat(61)].join(".");
  assert.equal(mailbox254.length, 254);
  for (const email of [local64 + "@example.com", "owner@" + label63 + ".com", mailbox254]) {
    assert.equal(isValidWorkEmail(email), true, email);
  }
  for (const email of [local64 + "o@example.com", "owner@" + label63 + "s.com", mailbox254 + "c"]) {
    assert.equal(isValidWorkEmail(email), false, email);
  }
});
