import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import "next/dist/server/node-environment-baseline";
import { AfterContext } from "next/dist/server/after/after-context";
import { workAsyncStorage, type WorkStore } from "next/dist/server/app-render/work-async-storage.external";
import { workUnitAsyncStorage, type RequestStore } from "next/dist/server/app-render/work-unit-async-storage.external";
import type { LeadSignup } from "@/lib/leads";

const origin = "https://uncharted.sh";
const signup: LeadSignup = {
  name: "Test Owner",
  email: "OWNER@example.com",
  shopName: "Example Bakery",
  segment: "bakery",
  turnstileToken: "",
};
const id = "3a0b1add-67b5-49d8-8b36-469aecc3110b";

function request(payload: object, from: string | null = origin) {
  const headers = new Headers({ "content-type": "application/json" });
  if (from) headers.set("origin", from);
  return new Request("http://localhost:3001/api/leads", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
}

async function setup(t: TestContext, options: {
  allowed?: boolean; email?: boolean; emailFails?: boolean; turnstile?: boolean; approved?: boolean;
} = {}) {
  const originalEnv = process.env;
  process.env = {
    ...originalEnv,
    NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
    SUPABASE_SERVICE_ROLE_KEY: "fixture-service-role",
    RESEND_API_KEY: options.email ? "fixture-email" : undefined,
    TURNSTILE_SECRET_KEY: options.turnstile ? "fixture-turnstile" : undefined,
    VERCEL: "1",
  };
  t.after(() => { process.env = originalEnv; });

  const calls: { url: URL; init?: RequestInit }[] = [];
  const leads = new Map<string, object>();
  t.mock.method(globalThis, "fetch", async (input: string | URL, init?: RequestInit) => {
    const url = new URL(input);
    calls.push({ url, init });
    if (url.pathname === "/rest/v1/rpc/consume_lead_rate_limit") {
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fixture-service-role");
      return Response.json(options.allowed ?? true);
    }
    if (url.pathname === "/rest/v1/leads") {
      if (init?.method === "PATCH") {
        assert.deepEqual(JSON.parse(String(init.body)), { status: "approved", shop_id: id });
        assert.equal(url.searchParams.get("email"), "eq.owner@example.com");
        return Response.json({ id, email: "owner@example.com", shop_id: id });
      }
      if (init?.method === "GET") {
        assert.equal(url.searchParams.get("email"), "eq.owner@example.com");
        assert.equal(url.searchParams.get("status"), "eq.approved");
        return Response.json(options.approved ? [{ id, email: "owner@example.com", shop_id: id }] : []);
      }
      const row = JSON.parse(String(init?.body));
      assert.match(new Headers(init?.headers).get("prefer") ?? "", /resolution=ignore-duplicates/);
      assert.equal(url.searchParams.get("on_conflict"), "email");
      if (leads.has(row.email)) return Response.json([]);
      leads.set(row.email, row);
      return Response.json([{ id }]);
    }
    if (url.hostname === "challenges.cloudflare.com") {
      return Response.json({ success: false, "error-codes": ["invalid-input-response"] });
    }
    if (url.hostname === "api.resend.com") {
      return Response.json({}, { status: options.emailFails ? 503 : 200 });
    }
    throw new Error("Unexpected fetch.");
  });
  const route = await import("./route");
  const afterResponse: (() => Promise<void>)[] = [];
  const afterContext = new AfterContext({ waitUntil: undefined, onClose: () => {}, onTaskError: undefined });
  t.mock.method(afterContext, "after", (callback: () => Promise<void>) => { afterResponse.push(callback); });
  const work = { afterContext } as WorkStore;
  const unit = { type: "request" } as RequestStore;
  return {
    ...route,
    POST: (request: Request) => workAsyncStorage.run(work, () => workUnitAsyncStorage.run(unit, () => route.POST(request))),
    leads,
    calls,
    afterResponse,
  };
}

test("stores one normalized signup, responds the same to a duplicate, and emails once", async (t) => {
  const { POST, calls, leads, afterResponse } = await setup(t, { email: true });
  for (const email of [signup.email, signup.email.toLowerCase()]) {
    const req = request({ ...signup, email, website: "", instagramHandle: "" });
    req.headers.set("x-forwarded-for", "192.0.2.1");
    req.headers.set("x-vercel-forwarded-for", "192.0.2.2");
    const response = await POST(req);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
    assert.equal(response.headers.get("access-control-expose-headers"), "Retry-After");
    assert.equal(response.headers.get("retry-after"), null);
    assert.deepEqual(await response.json(), { ok: true });
  }
  assert.equal(leads.size, 1);
  const { consent_at, ...row } = leads.get("owner@example.com") as { consent_at: string };
  assert.ok(Number.isFinite(Date.parse(consent_at)));
  assert.deepEqual(row, {
    name: signup.name, email: "owner@example.com", shop_name: signup.shopName, segment: signup.segment,
    website: null, instagram_handle: null, city: null,
  });
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { client_ip: "192.0.2.2" });
  assert.equal(afterResponse.length, 2);
  assert.equal(calls.some(({ url }) => url.hostname === "api.resend.com"), false);
  await Promise.all(afterResponse.map((callback) => callback()));
  const emails = calls.filter(({ url }) => url.hostname === "api.resend.com");
  assert.equal(emails.length, 1);
  const message = JSON.parse(String(emails[0].init?.body));
  assert.deepEqual(message.to, ["ayush@uncharted.sh"]);
  assert.match(message.from, /@mail\.uncharted\.sh>/);
});

test("allows CORS preflight for the landing domains and rejects missing or foreign origins", async (t) => {
  const { OPTIONS, POST, calls } = await setup(t);
  for (const from of [origin, "https://www.uncharted.sh"]) {
    const response = OPTIONS(new Request("http://localhost:3001/api/leads", { method: "OPTIONS", headers: { origin: from } }));
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), from);
    assert.equal(response.headers.get("access-control-expose-headers"), "Retry-After");
    assert.equal(response.headers.get("access-control-allow-headers"), "Content-Type");
  }
  for (const from of ["https://uncharted.sh.example.com", null]) {
    const response = await POST(request(signup, from));
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
    assert.equal(response.headers.get("access-control-expose-headers"), null);
    assert.deepEqual(await response.json(), { ok: false, code: "invalid" });
  }
  assert.equal(calls.length, 0);
});

test("allows only matching uncharted-site Vercel origins on map previews", async (t) => {
  const { OPTIONS, POST, calls } = await setup(t);
  const hashOrigin = "https://uncharted-site-qdri9ctjh-ayushs06s-projects.vercel.app";
  const branchOrigin = "https://uncharted-site-git-feat-landing-kit-ayushs06s-projects.vercel.app";
  const preflight = (from: string) =>
    OPTIONS(new Request("http://localhost:3001/api/leads", { method: "OPTIONS", headers: { origin: from } }));

  for (const environment of ["production", "development", undefined]) {
    process.env.VERCEL_ENV = environment;
    for (const from of [hashOrigin, branchOrigin]) {
      const response = preflight(from);
      assert.equal(response.status, 403);
      assert.equal(response.headers.get("access-control-allow-origin"), null);
    }
  }

  process.env.VERCEL_ENV = "preview";
  for (const from of [
    "https://another-site-qdri9ctjh-ayushs06s-projects.vercel.app",
    "https://uncharted-site-qdri9ctjh-another-team.vercel.app",
    "https://uncharted-site-extra-qdri9ctjh-ayushs06s-projects.vercel.app",
    `${hashOrigin}.example.com`,
    `${hashOrigin}:444`,
    hashOrigin.replace("https:", "http:"),
  ]) {
    const response = preflight(from);
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  }
  assert.equal(calls.length, 0);

  for (const from of [hashOrigin, branchOrigin]) {
    const options = preflight(from);
    assert.equal(options.status, 204);
    assert.equal(options.headers.get("access-control-allow-origin"), from);
    const response = await POST(request(signup, from));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), from);
    assert.deepEqual(await response.json(), { ok: true });
  }
});

test("returns rate_limited without inserting a lead when the database denies the IP", async (t) => {
  const { POST, calls } = await setup(t, { allowed: false });
  let now = Date.parse("2026-12-03T12:06:59.250Z");
  t.mock.method(Date, "now", () => now);
  const response = await POST(request(signup));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "481");
  assert.equal(response.headers.get("access-control-expose-headers"), "Retry-After");
  assert.deepEqual(await response.json(), { ok: false, code: "rate_limited" });
  assert.equal(calls.length, 1);

  now = Date.parse("2026-12-03T12:14:59.999Z");
  const lastMillisecond = await POST(request(signup));
  assert.equal(lastMillisecond.headers.get("retry-after"), "1");
});

test("accepts the exact local site origin only in development without VERCEL_ENV", async (t) => {
  const { OPTIONS, POST, calls } = await setup(t);
  const localOrigin = "http://localhost:3000";
  const preflight = (from: string) =>
    OPTIONS(new Request("http://localhost:3001/api/leads", { method: "OPTIONS", headers: { origin: from } }));

  for (const VERCEL_ENV of ["preview", "production"]) {
    process.env = { ...process.env, NODE_ENV: "production", VERCEL_ENV };
    assert.equal(preflight(localOrigin).status, 403);
    assert.equal((await POST(request(signup, localOrigin))).status, 403);
    process.env = { ...process.env, NODE_ENV: "development", VERCEL_ENV };
    assert.equal(preflight(localOrigin).status, 403);
    assert.equal((await POST(request(signup, localOrigin))).status, 403);
  }
  process.env = { ...process.env, NODE_ENV: "production", VERCEL_ENV: undefined };
  assert.equal(preflight(localOrigin).status, 403);
  process.env = { ...process.env, NODE_ENV: "development", VERCEL_ENV: undefined };
  assert.equal(preflight("http://localhost:3002").status, 403);
  assert.equal(preflight("http://localhost.example.com:3000").status, 403);
  assert.equal(calls.length, 0);

  const preflightResponse = preflight(localOrigin);
  assert.equal(preflightResponse.status, 204);
  assert.equal(preflightResponse.headers.get("access-control-allow-origin"), localOrigin);
  const response = await POST(request(signup, localOrigin));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), localOrigin);
  assert.deepEqual(await response.json(), { ok: true });
});

test("does not store malformed, honeypot, or rejected Turnstile signups", async (t) => {
  const { POST, calls, leads } = await setup(t, { turnstile: true });
  assert.deepEqual(await (await POST(request({ ...signup, email: "bad" }))).json(), { ok: false, code: "invalid" });
  assert.deepEqual(await (await POST(request({ ...signup, contactUrl: "filled" }))).json(), { ok: true });
  for (const token of ["", "rejected-token"]) {
    const response = await POST(request({ ...signup, turnstileToken: token }));
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { ok: false, code: "spam_suspected" });
  }
  assert.equal(leads.size, 0);
  assert.equal(calls.filter(({ url }) => url.hostname === "challenges.cloudflare.com").length, 1);
});

test("an email delivery failure does not fail the stored signup", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const { POST, leads, afterResponse } = await setup(t, { email: true, emailFails: true });
  assert.deepEqual(await (await POST(request(signup))).json(), { ok: true });
  assert.equal(leads.size, 1);
  await afterResponse[0]();
  assert.equal(log.mock.callCount(), 1);
});

test("approval associates the normalized email with its shop and Backend can read approved only", async (t) => {
  await setup(t, { approved: true });
  const { approveLead, getApprovedLeadByEmail } = await import("@/lib/leads/server");
  const approval = { id, email: "owner@example.com", shop_id: id };
  assert.deepEqual(await approveLead(signup.email, id), approval);
  assert.deepEqual(await getApprovedLeadByEmail(signup.email), approval);
});

test("Backend gets no approved lead when the database returns no match", async (t) => {
  await setup(t);
  const { getApprovedLeadByEmail } = await import("@/lib/leads/server");
  assert.equal(await getApprovedLeadByEmail(signup.email), null);
});
