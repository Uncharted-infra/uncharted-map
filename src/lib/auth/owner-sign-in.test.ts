import assert from "node:assert/strict";
import { test } from "node:test";
import { getVerificationPreview, previewVerificationError, verificationNotice } from "./owner-mfa-screen";
import { ownerSignInDestination } from "./owner-sign-in";

test("owner sign-in preserves the destination without looping back into sign-in", () => {
  assert.equal(ownerSignInDestination("/dashboard/orders?view=today#queue"), "/dashboard/orders?view=today#queue");
  for (const destination of ["/verify?next=/orders", "/verify/", "/login#start", "/pending", "/signup", "//example.org", ["/dashboard/orders"]]) {
    assert.equal(ownerSignInDestination(destination), "/dashboard");
  }
});

test("email verification keeps the form open for a wrong code but requires a fresh code after expiry or lockout", () => {
  const wrongCode = verificationNotice({ code: "CODE_INVALID", attemptsLeft: 1 });
  assert.equal(wrongCode.title, "That code is incorrect");
  assert.match(wrongCode.message, /1 attempt left/);
  assert.equal(wrongCode.needsNewCode, false);
  for (const [code, title] of [["CODE_EXPIRED", "That code expired"], ["TOO_MANY_ATTEMPTS", "Too many attempts"]]) {
    const notice = verificationNotice({ code });
    assert.equal(notice.title, title);
    assert.equal(notice.needsNewCode, true);
  }
});

test("verification fixtures are available only in local mock mode", () => {
  assert.equal(getVerificationPreview(false, "locked"), undefined);
  assert.equal(getVerificationPreview(true, "unknown"), "default");
  assert.deepEqual(previewVerificationError(getVerificationPreview(true, "wrong")), { code: "CODE_INVALID", attemptsLeft: 4 });
  assert.equal(previewVerificationError(getVerificationPreview(true, "expired"))?.code, "CODE_EXPIRED");
  assert.equal(previewVerificationError(getVerificationPreview(true, "locked"))?.code, "TOO_MANY_ATTEMPTS");
});
