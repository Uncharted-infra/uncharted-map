import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertOwnerShopId,
  CrossShopAccessError,
  evaluateOwnerAccess,
  ownerAccessErrorResponse,
} from "./owner";
import { AuthOtpRateLimiter } from "./rate-limit";
import {
  authEmailSchema,
  buildAuthCookieOptions,
  clearAuthCookieOptions,
  formatClearedCookieHeader,
  getAuthCallbackUrl,
  getRequestOrigin,
  isSameOriginRequest,
  isSecureRequest,
  isSupabaseAuthCookieName,
  sanitizeNextPath,
} from "./security";
import type { PilotShop } from "../pilot/contract";

const SAMPLE_SHOP: PilotShop = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "pilot-staging-ice-cream",
  name: "Pilot Staging Ice Cream",
  pickupWindow: null,
  responseMinutes: 60,
  published: false,
  paused: false,
};

test("signup magic links match the exact callback URL on the public request origin", () => {
  const request = {
    url: "http://localhost:3001/api/auth/otp",
    headers: new Headers({
      "x-forwarded-proto": "https",
      "x-forwarded-host": "map.uncharted.sh",
    }),
  };
  const callback = "https://map.uncharted.sh/auth/callback";
  for (const next of [undefined, "/dashboard", "//unrelated.example"]) {
    assert.equal(getAuthCallbackUrl(request, next), callback);
  }
  assert.equal(
    getAuthCallbackUrl(request, "/pilot?tab=orders#queue"),
    `${callback}?next=%2Fpilot%3Ftab%3Dorders%23queue`,
  );
  assert.equal(getAuthCallbackUrl({ ...request, headers: new Headers() }), "http://localhost:3001/auth/callback");
});

test("sanitizeNextPath allows same-origin relative paths and blocks open redirects", () => {
  assert.equal(sanitizeNextPath("/dashboard"), "/dashboard");
  assert.equal(sanitizeNextPath("/pilot?tab=orders#queue"), "/pilot?tab=orders#queue");
  assert.equal(sanitizeNextPath("  /dashboard/menu  "), "/dashboard/menu");

  for (const unsafe of [
    null,
    undefined,
    "",
    "dashboard",
    "https://evil.example/dashboard",
    "http://evil.example",
    "//evil.example/dashboard",
    "///evil.example",
    "/\\evil.example",
    "\\/evil.example",
    "/dashboard\r\nSet-Cookie: a=b",
    "javascript:alert(1)",
    "/auth/callback?next=/dashboard",
    "/auth/signout",
    "/api/auth/otp",
  ]) {
    assert.equal(sanitizeNextPath(unsafe, "/dashboard"), "/dashboard", `should reject ${String(unsafe)}`);
  }
});

test("buildAuthCookieOptions and clearAuthCookieOptions enforce HttpOnly, Secure, SameSite, and domain", () => {
  const prod = buildAuthCookieOptions({ maxAge: 3600 }, { domain: ".uncharted.sh", secure: true });
  assert.equal(prod.httpOnly, true);
  assert.equal(prod.secure, true);
  assert.equal(prod.sameSite, "lax");
  assert.equal(prod.domain, ".uncharted.sh");
  assert.equal(prod.path, "/");

  // Caller cannot weaken httpOnly or SameSite=none
  const hardened = buildAuthCookieOptions(
    { httpOnly: false, sameSite: "none", secure: false },
    { domain: ".uncharted.sh", secure: false },
  );
  assert.equal(hardened.httpOnly, true);
  assert.equal(hardened.sameSite, "lax");
  assert.equal(hardened.secure, true);

  // Localhost omits domain and respects non-HTTPS secure=false
  const local = buildAuthCookieOptions({ sameSite: "strict" }, { secure: false });
  assert.equal(local.domain, undefined);
  assert.equal(local.httpOnly, true);
  assert.equal(local.sameSite, "strict");
  assert.equal(local.secure, false);

  const cleared = clearAuthCookieOptions({ domain: ".uncharted.sh", secure: true });
  assert.equal(cleared.maxAge, 0);
  assert.equal(cleared.expires?.getTime(), 0);
  assert.equal(cleared.domain, ".uncharted.sh");
  assert.equal(cleared.httpOnly, true);
  assert.equal(cleared.secure, true);

  assert.equal(isSecureRequest({ url: "https://map.uncharted.sh/login" }), true);
  assert.equal(
    isSecureRequest({
      url: "http://localhost:3001/login",
      headers: new Headers({ "x-forwarded-proto": "https" }),
    }),
    true,
  );
  assert.equal(isSecureRequest({ url: "http://localhost:3001/login" }), false);

  assert.equal(isSupabaseAuthCookieName("sb-yomiiwhwkconblcxweyj-auth-token"), true);
  assert.equal(isSupabaseAuthCookieName("sb-yomiiwhwkconblcxweyj-auth-token.0"), true);
  assert.equal(isSupabaseAuthCookieName("sb-yomiiwhwkconblcxweyj-auth-token-code-verifier"), true);
  assert.equal(isSupabaseAuthCookieName("other-cookie"), false);
});

test("AuthOtpRateLimiter enforces cooldown, per-email cap, and per-IP cap", () => {
  const limiter = new AuthOtpRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxPerEmail: 2,
    maxPerIp: 3,
    emailCooldownMs: 60 * 1000,
  });

  const t0 = 1_700_000_000_000;
  assert.equal(limiter.checkAndConsume({ email: "Owner@Shop.com", ip: "198.51.100.1" }, t0).allowed, true);

  // Immediate repeat hits cooldown (case-insensitive email)
  const cooldownHit = limiter.checkAndConsume({ email: "owner@shop.com", ip: "198.51.100.1" }, t0 + 10_000);
  assert.equal(cooldownHit.allowed, false);
  assert.equal(cooldownHit.reason, "cooldown");
  assert.equal(cooldownHit.retryAfterSeconds, 50);

  // After cooldown, second email request succeeds
  assert.equal(limiter.checkAndConsume({ email: "owner@shop.com", ip: "198.51.100.1" }, t0 + 61_000).allowed, true);

  // Third email request within window hits per-email cap
  const emailCapHit = limiter.checkAndConsume({ email: "owner@shop.com", ip: "198.51.100.1" }, t0 + 122_000);
  assert.equal(emailCapHit.allowed, false);
  assert.equal(emailCapHit.reason, "email_limit");

  // Another email on same IP consumes 3rd IP slot, 4th hits per-IP cap
  assert.equal(limiter.checkAndConsume({ email: "other@shop.com", ip: "198.51.100.1" }, t0 + 123_000).allowed, true);
  const ipCapHit = limiter.checkAndConsume({ email: "third@shop.com", ip: "198.51.100.1" }, t0 + 124_000);
  assert.equal(ipCapHit.allowed, false);
  assert.equal(ipCapHit.reason, "ip_limit");

  // After window expires, requests are allowed again
  assert.equal(
    limiter.checkAndConsume({ email: "owner@shop.com", ip: "198.51.100.1" }, t0 + 16 * 60 * 1000).allowed,
    true,
  );
});

test("evaluateOwnerAccess gates on verified shop_members, blocks unprovisioned accounts, and supports TID-40 aal2 MFA", async () => {
  const mockResult = await evaluateOwnerAccess({
    hasSupabaseEnv: false,
    getUser: async () => null,
    getAssuranceLevel: async () => ({ currentLevel: null, nextLevel: null }),
    getOwnerShop: async () => null,
  });
  assert.equal(mockResult.status, "mock");

  const unauthResult = await evaluateOwnerAccess({
    hasSupabaseEnv: true,
    getUser: async () => null,
    getAssuranceLevel: async () => ({ currentLevel: null, nextLevel: null }),
    getOwnerShop: async () => SAMPLE_SHOP,
  });
  assert.equal(unauthResult.status, "unauthenticated");
  const unauthRes = ownerAccessErrorResponse(unauthResult);
  assert.equal(unauthRes.status, 401);
  assert.equal((await unauthRes.json()).code, "UNAUTHENTICATED");

  // Signed-in user without shop_members row gets unprovisioned, never demo data
  const unprovResult = await evaluateOwnerAccess({
    hasSupabaseEnv: true,
    getUser: async () => ({ id: "user-1", email: "new@shop.com" }),
    getAssuranceLevel: async () => ({ currentLevel: "aal1", nextLevel: "aal1" }),
    getOwnerShop: async () => null,
  });
  assert.equal(unprovResult.status, "unprovisioned");
  const unprovRes = ownerAccessErrorResponse(unprovResult);
  assert.equal(unprovRes.status, 403);
  assert.equal((await unprovRes.json()).code, "SHOP_NOT_PROVISIONED");

  // TID-40 readiness: aal1 fails when requireMfa is enabled
  const mfaRequiredResult = await evaluateOwnerAccess(
    {
      hasSupabaseEnv: true,
      getUser: async () => ({ id: "user-1", email: "owner@shop.com" }),
      getAssuranceLevel: async () => ({ currentLevel: "aal1", nextLevel: "aal2" }),
      getOwnerShop: async () => SAMPLE_SHOP,
    },
    { requireMfa: true },
  );
  assert.equal(mfaRequiredResult.status, "mfa_required");
  const mfaRes = ownerAccessErrorResponse(mfaRequiredResult);
  assert.equal(mfaRes.status, 403);
  assert.equal((await mfaRes.json()).code, "MFA_REQUIRED");

  // aal2 + verified shop_members succeeds
  const authorizedResult = await evaluateOwnerAccess(
    {
      hasSupabaseEnv: true,
      getUser: async () => ({ id: "user-1", email: "owner@shop.com" }),
      getAssuranceLevel: async () => ({ currentLevel: "aal2", nextLevel: "aal2" }),
      getOwnerShop: async () => SAMPLE_SHOP,
    },
    { requireMfa: true },
  );
  assert.equal(authorizedResult.status, "authorized");
  assert.equal(authorizedResult.shop.id, SAMPLE_SHOP.id);
  assert.equal(authorizedResult.aal, "aal2");

  // Application-layer cross-shop guard
  assert.doesNotThrow(() => assertOwnerShopId(SAMPLE_SHOP, SAMPLE_SHOP.id));
  assert.throws(
    () => assertOwnerShopId(SAMPLE_SHOP, "22222222-2222-4222-8222-222222222222"),
    CrossShopAccessError,
  );
});

test("authEmailSchema accepts valid RFC mailbox punctuation and rejects malformed addresses", () => {
  for (const valid of [
    "owner@shop.com",
    "ben&jerry@sweets-shop.com",
    "o'neil+pilot@xn--bcher-kva.example",
  ]) {
    assert.equal(authEmailSchema.safeParse(valid).success, true, `expected valid: ${valid}`);
  }
  for (const invalid of ["", "not-an-email", "a@b", "a@b..com", "a b@shop.com", "@shop.com"]) {
    assert.equal(authEmailSchema.safeParse(invalid).success, false, `expected invalid: ${invalid}`);
  }
});

test("isSameOriginRequest blocks cross-site auth submissions and formatClearedCookieHeader preserves domain", () => {
  assert.equal(
    isSameOriginRequest(
      {
        url: "https://map.uncharted.sh/api/auth/verify-otp",
        headers: new Headers({
          origin: "https://map.uncharted.sh",
          "sec-fetch-site": "same-origin",
          "content-type": "application/json",
        }),
      },
      { requireJsonContentType: true },
    ),
    true,
  );

  // Cross-site Origin rejected
  assert.equal(
    isSameOriginRequest(
      {
        url: "https://map.uncharted.sh/api/auth/verify-otp",
        headers: new Headers({
          origin: "https://evil.example",
          "sec-fetch-site": "cross-site",
          "content-type": "application/json",
        }),
      },
      { requireJsonContentType: true },
    ),
    false,
  );

  // Non-JSON simple form POST rejected on JSON endpoints
  assert.equal(
    isSameOriginRequest(
      {
        url: "https://map.uncharted.sh/api/auth/verify-otp",
        headers: new Headers({
          origin: "https://map.uncharted.sh",
          "content-type": "application/x-www-form-urlencoded",
        }),
      },
      { requireJsonContentType: true },
    ),
    false,
  );

  // Network / forwarded host matching browser origin is allowed and resolved consistently
  const networkReq = {
    url: "http://localhost:3001/api/auth/otp",
    headers: new Headers({
      host: "192.168.1.42:3001",
      origin: "http://192.168.1.42:3001",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json",
    }),
  };
  assert.equal(getRequestOrigin(networkReq), "http://192.168.1.42:3001");
  assert.equal(isSameOriginRequest(networkReq, { requireJsonContentType: true }), true);

  // Reverse proxy forwarded proto + host is used for outward-facing origin
  assert.equal(
    getRequestOrigin({
      url: "http://127.0.0.1:3001/auth/signout",
      headers: new Headers({
        "x-forwarded-proto": "https",
        "x-forwarded-host": "map.uncharted.sh",
        host: "127.0.0.1:3001",
      }),
    }),
    "https://map.uncharted.sh",
  );

  // Domain-scoped and host-only cleared cookie headers can both be emitted without collision
  const domainHeader = formatClearedCookieHeader("sb-test-auth-token", {
    domain: ".uncharted.sh",
    secure: true,
  });
  const hostHeader = formatClearedCookieHeader("sb-test-auth-token", { secure: true });
  assert.match(domainHeader, /Domain=\.uncharted\.sh/);
  assert.match(domainHeader, /Max-Age=0/);
  assert.match(domainHeader, /HttpOnly/);
  assert.match(domainHeader, /Secure/);
  assert.doesNotMatch(hostHeader, /Domain=/);
});
