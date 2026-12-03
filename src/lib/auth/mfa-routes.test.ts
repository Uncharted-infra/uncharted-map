import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { createOwnerMfaHandlers, hashOwnerMfaCode } from "./mfa-routes";
import type { MfaIdentity, MfaStore } from "./mfa-store";

const identity = { userId: "owner", sessionId: "session-a", email: "owner@example.com", verified: false };
const secret = "fixture-secret-not-used-outside-tests";
const code = "012345";
const origin = "https://map.example.invalid";

function request(route: "challenge" | "verify" | "status", body?: object, requestOrigin = origin) {
  return new NextRequest(`${origin}/api/auth/mfa/${route}`, body === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: requestOrigin },
    body: JSON.stringify(body),
  });
}

function setup({
  getIdentity = async () => identity,
  reserve = async () => ({ code: "SENT" } as const),
  verify = async () => ({ code: "VERIFIED" } as const),
  status = async () => ({ sendsLeftToday: 10, resendInSeconds: 0, dailyResetInSeconds: 123 }),
  sendError = false,
}: {
  getIdentity?: () => Promise<MfaIdentity | "UNAUTHENTICATED" | "SHOP_NOT_PROVISIONED">;
  reserve?: MfaStore["reserve"];
  verify?: MfaStore["verify"];
  status?: MfaStore["status"];
  sendError?: boolean;
} = {}) {
  const emails: { address: string; code: string }[] = [];
  const reservations: { identity: MfaIdentity; hash: string }[] = [];
  const cancellations: string[] = [];
  const verifications: { identity: MfaIdentity; hash: string }[] = [];
  const handlers = createOwnerMfaHandlers({
    getIdentity,
    getStore: () => ({
      reserve(owner, hash) {
        reservations.push({ identity: owner, hash });
        return reserve(owner, hash);
      },
      async cancel(_, hash) { cancellations.push(hash); },
      verify(owner, hash) {
        verifications.push({ identity: owner, hash });
        return verify(owner, hash);
      },
      status,
    }),
    getEmailSender: () => ({
      async send(address, sentCode) {
        if (sendError) throw new Error("test delivery failure");
        emails.push({ address, code: sentCode });
      },
    }),
    getHmacSecret: () => secret,
    generateCode: () => code,
  });
  return { ...handlers, emails, reservations, cancellations, verifications };
}

async function expectError(response: Response, status: number, errorCode: string) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const body = await response.json();
  assert.equal(body.ok, false);
  assert.equal(body.code, errorCode);
  assert.equal(typeof body.message, "string");
  return body;
}

test("challenge and verify use the account recipient and only pass a session-bound HMAC to storage", async () => {
  const handlers = setup();
  const response = await handlers.challenge(request("challenge", {}));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), {
    ok: true, maskedEmail: "o***@example.com", expiresInSeconds: 600, resendInSeconds: 60,
  });
  assert.deepEqual(handlers.emails, [{ address: identity.email, code }]);
  const [reservation] = handlers.reservations;
  assert.match(reservation.hash, /^[a-f0-9]{64}$/);
  assert.equal(reservation.hash, hashOwnerMfaCode(secret, identity, code));
  assert.notEqual(reservation.hash, hashOwnerMfaCode(secret, { ...identity, sessionId: "session-b" }, code));
  assert.notEqual(reservation.hash, hashOwnerMfaCode(secret, { ...identity, userId: "other" }, code));
  assert.notEqual(reservation.hash, hashOwnerMfaCode("different-secret", identity, code));

  const verified = await handlers.verify(request("verify", { code }));
  assert.equal(verified.status, 200);
  assert.deepEqual(await verified.json(), { ok: true, next: "/dashboard" });
  assert.deepEqual(handlers.verifications, [reservation]);
});

test("challenge translates cooldown and daily cap without calling the sender", async () => {
  for (const [code, retryAfterSeconds] of [["RATE_LIMITED", 40], ["DAILY_LIMIT", 3900]] as const) {
    const handlers = setup({ reserve: async () => ({ code, retryAfterSeconds }) });
    const response = await handlers.challenge(request("challenge", {}));
    assert.equal(response.headers.get("Retry-After"), String(retryAfterSeconds));
    assert.equal((await expectError(response, 429, code)).retryAfterSeconds, retryAfterSeconds);
    assert.deepEqual(handlers.emails, []);
  }
  const failed = setup({ sendError: true });
  await expectError(await failed.challenge(request("challenge", {})), 503, "EMAIL_UNAVAILABLE");
  assert.deepEqual(failed.cancellations, [failed.reservations[0].hash]);
});

test("verify validates six digits before counting attempts and exposes distinct challenge errors", async () => {
  const handlers = setup();
  for (const invalid of [123456, "12345", "1234567", " 12345", "１２３４５６", "123456\n"]) {
    await expectError(await handlers.verify(request("verify", { code: invalid })), 400, "INVALID_INPUT");
  }
  assert.deepEqual(handlers.verifications, []);
  for (const [result, status] of [
    [{ code: "CODE_INVALID", attemptsLeft: 4 }, 400],
    [{ code: "CODE_EXPIRED" }, 410],
    [{ code: "TOO_MANY_ATTEMPTS" }, 429],
    [{ code: "NO_ACTIVE_CODE" }, 404],
  ] as const) {
    const handler = setup({ verify: async () => result });
    const body = await expectError(await handler.verify(request("verify", { code })), status, result.code);
    if (result.code === "CODE_INVALID") assert.equal(body.attemptsLeft, 4);
  }
});

test("status is read-only and all endpoints require an authenticated provisioned owner", async () => {
  const handlers = setup({
    getIdentity: async () => ({ ...identity, verified: true }),
    status: async () => ({ sendsLeftToday: 0, resendInSeconds: 60, dailyResetInSeconds: 123 }),
  });
  assert.deepEqual(await (await handlers.status(request("status"))).json(), {
    ok: true, verified: true, maskedEmail: "o***@example.com", sendsLeftToday: 0, resendInSeconds: 123,
  });
  assert.deepEqual(handlers.reservations, []);
  for (const [code, status] of [["UNAUTHENTICATED", 401], ["SHOP_NOT_PROVISIONED", 403]] as const) {
    const blocked = setup({ getIdentity: async () => code });
    await expectError(await blocked.status(request("status")), status, code);
    await expectError(await blocked.challenge(request("challenge", {})), status, code);
    await expectError(await blocked.verify(request("verify", { code: "012345" })), status, code);
    assert.deepEqual(blocked.reservations, []);
    assert.deepEqual(blocked.verifications, []);
  }
});

test("POSTs reject cross-site origins and challenge will not accept a supplied email", async () => {
  const handlers = setup({ getIdentity: async () => assert.fail("cross-origin request was authenticated") });
  const foreign = "https://another.example.invalid";
  await expectError(await handlers.challenge(request("challenge", {}, foreign)), 403, "FORBIDDEN_ORIGIN");
  await expectError(await handlers.verify(request("verify", { code }, foreign)), 403, "FORBIDDEN_ORIGIN");
  const owner = setup();
  await expectError(await owner.challenge(request("challenge", { email: "recipient@example.com" })), 400, "INVALID_INPUT");
  assert.deepEqual(owner.reservations, []);
});
