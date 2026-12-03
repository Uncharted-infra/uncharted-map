import assert from "node:assert/strict";
import test from "node:test";
import { isPublicLeadSubmission } from "./proxy";

test("only POST and OPTIONS to the exact leads path bypass auth", () => {
  assert.equal(isPublicLeadSubmission("/api/leads", "POST"), true);
  assert.equal(isPublicLeadSubmission("/api/leads", "OPTIONS"), true);
  for (const method of ["GET", "HEAD", "PUT", "DELETE"]) {
    assert.equal(isPublicLeadSubmission("/api/leads", method), false);
  }
  for (const path of ["/api/leads/", "/api/leads/x", "/api/leads-extra"]) {
    assert.equal(isPublicLeadSubmission(path, "POST"), false);
    assert.equal(isPublicLeadSubmission(path, "OPTIONS"), false);
  }
});
