import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";

const stagingUrl = "postgresql://postgres.staging@pooler.example:5432/postgres?sslmode=require";
const password = "fixture:@/%";

function runPush(url: string, passwordFromEnv = "", args: string[] = [], expectedUrl = stagingUrl) {
  const dir = mkdtempSync(join(tmpdir(), "staging-db-push-"));
  try {
    writeFileSync(join(dir, "pnpm"), `#!/usr/bin/env node
const assert = require("node:assert/strict");
assert.deepEqual(process.argv.slice(2), [
  "dlx", "supabase@2.122.1", "db", "push", "--db-url", ${JSON.stringify(expectedUrl)}, ...${JSON.stringify(args)}
]);
assert.equal(process.env.PGPASSWORD, ${JSON.stringify(password)});
assert.equal(process.env.STAGING_DB_URL, undefined);
console.log("Fake Supabase CLI invoked");
`, { mode: 0o700 });
    return spawnSync("bash", ["scripts/staging-db-push.sh", ...args], {
      env: {
        ...process.env,
        PATH: `${dir}${delimiter}${process.env.PATH}`,
        STAGING_DB_URL: url,
        PGPASSWORD: passwordFromEnv,
      },
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("staging push forwards dry-run and yes without putting the decoded password in argv", () => {
  const fullUrl = new URL(stagingUrl);
  fullUrl.password = encodeURIComponent(password);
  for (const [url, envPassword] of [[fullUrl.href, ""], [stagingUrl, password]]) {
    const result = runPush(url, envPassword, ["--dry-run", "--yes"]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Fake Supabase CLI invoked/);
  }
});

test("staging push requires --yes for unattended applies but not dry runs", () => {
  const rejected = runPush(stagingUrl, password);
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /without an interactive terminal requires --yes/);
  assert.equal(rejected.stdout, "");

  for (const flag of ["--yes", "--dry-run"]) {
    const result = runPush(stagingUrl, password, [flag]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Fake Supabase CLI invoked/);
  }
});

test("staging push preserves TLS verification options with a custom CA", () => {
  const url = stagingUrl.replace("sslmode=require", "sslmode=verify-full&sslrootcert=%2Fcerts%2Fstaging-ca.pem");
  const result = runPush(url, password, ["--dry-run"], url);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Fake Supabase CLI invoked/);
});

test("staging push rejects empty input, missing passwords, and production or overridden targets", () => {
  const invalid = [
    { url: "", message: /Set STAGING_DB_URL/ },
    { url: stagingUrl, message: /Supply the staging database password/ },
    { url: "postgresql://postgres.%79omiiwhwkconblcxweyj@pooler.example/postgres", message: /refusing.*production/i },
    { url: `${stagingUrl}&password=fixture`, message: /no query options other than sslmode/ },
    { url: stagingUrl, args: ["--db-url=postgresql://example.com/db"], message: /Supported options/ },
  ];
  for (const { url, args, message } of invalid) {
    const result = runPush(url, "", args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
    assert.equal(result.stdout, "");
  }
});
