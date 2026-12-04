import assert from "node:assert/strict";
import test from "node:test";
import { googleCallbackUrl, resolveGoogleOwner, type GoogleOwnerStore } from "./google";

const owner = {
  id: "owner-id",
  email: "owner@example.test",
  identities: [{ provider: "google", identity_data: { sub: "google-owner" } }],
};
const google = { sub: "google-owner", email: "OwNeR@example.test", email_verified: true };

function fakeLeadStore(approvedEmails: string[]) {
  const lookups: string[] = [];
  const memberships = new Set<string>();
  const store: GoogleOwnerStore = {
    async getApprovedLeadByEmail(email) {
      lookups.push(email);
      return approvedEmails.includes(email) ? { id: "lead-id", email, shop_id: "shop-id" } : null;
    },
    async provisionApprovedOwner(id, lead) {
      assert.equal(lead.shop_id, "shop-id");
      memberships.add(id);
      return true;
    },
  };
  return { store, lookups, memberships };
}

test("an approved, Google-verified email provisions and continues to the requested path via /verify", async () => {
  const { store, lookups, memberships } = fakeLeadStore(["owner@example.test"]);
  const result = await resolveGoogleOwner(owner, google, store, "/dashboard/orders?status=open");
  assert.equal(result.keepSession, true);
  assert.equal(result.path, "/verify?next=%2Fdashboard%2Forders%3Fstatus%3Dopen");
  assert.deepEqual(lookups, ["owner@example.test"]);
  assert.deepEqual([...memberships], [owner.id]);
});

test("false or absent Google verification never looks up or provisions an approved lead", async () => {
  for (const email_verified of [false, undefined]) {
    const { store, lookups, memberships } = fakeLeadStore(["owner@example.test"]);
    assert.deepEqual(await resolveGoogleOwner(owner, { ...google, email_verified }, store, null), {
      path: "/login?error=email_unverified",
      keepSession: false,
    });
    assert.deepEqual(lookups, []);
    assert.equal(memberships.size, 0);
  }
});

test("matches the exact lowercased email; mismatched case in storage, aliases and unknown leads stay pending", async () => {
  for (const approvedEmails of [["Owner@example.test"], ["owner+shop@example.test"], []]) {
    const { store, lookups, memberships } = fakeLeadStore(approvedEmails);
    assert.deepEqual(await resolveGoogleOwner(owner, google, store, null), {
      path: "/pending",
      keepSession: false,
    });
    assert.deepEqual(lookups, ["owner@example.test"]);
    assert.equal(memberships.size, 0);
  }
});

test("a Google identity or email mismatch does not reach provisioning", async () => {
  const { store, lookups } = fakeLeadStore(["owner@example.test"]);
  for (const mismatch of [{ ...google, sub: "another-google-user" }, { ...google, email: "other@example.test" }]) {
    assert.deepEqual(await resolveGoogleOwner(owner, mismatch, store, null), {
      path: "/login?error=oauth_failed",
      keepSession: false,
    });
  }
  assert.deepEqual(lookups, []);
});

test("repeat Google sign-ins succeed and use the same membership", async () => {
  const { store, memberships } = fakeLeadStore(["owner@example.test"]);
  for (let count = 0; count < 2; count++) {
    assert.equal((await resolveGoogleOwner(owner, google, store, null)).keepSession, true);
  }
  assert.deepEqual([...memberships], [owner.id]);
});

test("database lookup errors are not treated as unapproved signups", async () => {
  const { store, memberships } = fakeLeadStore([]);
  const unavailable = new Error("Database unavailable");
  store.getApprovedLeadByEmail = async () => { throw unavailable; };
  await assert.rejects(resolveGoogleOwner(owner, google, store, null), unavailable);
  assert.equal(memberships.size, 0);
});

test("OAuth start and callback reject external next destinations and redirect loops", async () => {
  const { store } = fakeLeadStore(["owner@example.test"]);
  for (const next of ["https://other.example", "//other.example", "/auth/google?next=/dashboard"]) {
    assert.equal(googleCallbackUrl("https://map.example", next), "https://map.example/auth/callback?next=%2Fdashboard");
    assert.equal((await resolveGoogleOwner(owner, google, store, next)).path, "/verify?next=%2Fdashboard");
  }
});
