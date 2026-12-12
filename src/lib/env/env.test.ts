import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test, type TestContext } from "node:test";
import { publicEnv } from "./public";
import { appEnv, serverEnv, serverSecretNames } from "./server";

function setEnv(t: TestContext, name: string, value: string | undefined) {
  const previous = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  t.after(() => {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  });
}

test("missing environment uses development and does not require secrets", (t) => {
  setEnv(t, "VERCEL_ENV", undefined);
  setEnv(t, "STRIPE_SECRET_KEY", undefined);
  assert.equal(appEnv(), "development");
  assert.equal(serverEnv().STRIPE_SECRET_KEY, undefined);
  assert.ok(Object.keys(publicEnv).every((name) => name.startsWith("NEXT_PUBLIC_")));
});

test("missing production origin variables default to the public Uncharted domains", () => {
  const result = execFileSync(process.execPath, [
    "--import", "tsx", "-e",
    'const { mapOrigin, siteOrigin } = require("./src/lib/supabase/env.ts"); console.log(mapOrigin(), siteOrigin());',
  ], {
    encoding: "utf8",
    env: { ...process.env, NODE_ENV: "production", NEXT_PUBLIC_MAP_ORIGIN: "", NEXT_PUBLIC_SITE_ORIGIN: "" },
  });
  assert.equal(result.trim(), "https://map.uncharted.sh https://uncharted.sh");
});

for (const name of ["GEMINI_API_KEY", "LLM_API_KEY", "RESEND_API_KEY"] as const) {
  test(`${name} is optional and server-only`, (t) => {
    setEnv(t, name, "");
    assert.equal(serverEnv()[name], undefined);
    process.env[name] = "model_test_fake";
    assert.equal(serverEnv()[name], "model_test_fake");
    assert.ok(serverSecretNames.includes(name));
    assert.ok(!Object.hasOwn(publicEnv, `NEXT_PUBLIC_${name}`));
  });
}

for (const environment of ["development", "preview", "production"]) {
  test(`live Stripe key is ${environment === "production" ? "allowed" : "refused"} in ${environment}`, (t) => {
    setEnv(t, "VERCEL_ENV", environment);
    setEnv(t, "STRIPE_SECRET_KEY", "sk_live_fake");
    if (environment === "production") {
      assert.equal(serverEnv().STRIPE_SECRET_KEY, "sk_live_fake");
    } else {
      assert.throws(serverEnv, /Live Stripe keys are only allowed in production/);
    }
  });
}

test("preview accepts staging and refuses the production Supabase URL", (t) => {
  setEnv(t, "VERCEL_ENV", "preview");
  setEnv(t, "STRIPE_SECRET_KEY", "sk_test_fake");
  setEnv(t, "NEXT_PUBLIC_SUPABASE_URL", "https://staging-example.supabase.co");
  assert.equal(serverEnv().STRIPE_SECRET_KEY, "sk_test_fake");
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://yomiiwhwkconblcxweyj.supabase.co";
  assert.throws(serverEnv, /Preview must use staging Supabase/);
});

test("server environment is unavailable in the browser", (t) => {
  Object.defineProperty(globalThis, "window", { configurable: true, value: {} });
  t.after(() => Reflect.deleteProperty(globalThis, "window"));
  assert.throws(serverEnv, /not available in the browser/);
});
