import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await readFile(resolve(root, "shared-kit.manifest.json"), "utf8"));
const run = (base, ...args) => spawnSync(process.execPath, [resolve(base, "scripts/check-shared-kit.mjs"), ...args], { encoding: "utf8" });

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
