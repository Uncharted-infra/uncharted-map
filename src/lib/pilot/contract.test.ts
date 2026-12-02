import assert from "node:assert/strict";
import { test } from "node:test";
import {
  pickupWindowSchema,
  pilotCheckoutSchema,
  pilotOrderSchema,
  pilotOrderTransitionSchema,
  pilotOwnerPath,
  pilotStorefrontPath,
  pilotStorefrontSchema,
  type PilotOrderStatus,
} from "./contract";
import { getOwnerPilotFixture, getPilotStorefrontFixture, pilotFixtureProfileIds } from "./fixtures";

const ownerA = getOwnerPilotFixture(pilotFixtureProfileIds[0])!;
const ownerB = getOwnerPilotFixture(pilotFixtureProfileIds[1])!;
const { pickupWindow } = ownerA.shop;

test("owner fixtures are separate from one another and from the public projection", () => {
  for (const { shop, menu, orders } of [ownerA, ownerB]) {
    assert.ok(menu.every((item) => item.shopId === shop.id));
    assert.ok(orders.every((order) => order.shopId === shop.id && pilotOrderSchema.safeParse(order).success));

    const publicShop = getPilotStorefrontFixture(shop.slug)!;
    assert.deepEqual(pilotStorefrontSchema.parse(publicShop), publicShop);
    assert.deepEqual(publicShop.items.map(({ id }) => id), menu.filter(({ available }) => available).map(({ id }) => id));
  }
  assert.notEqual(ownerA.shop.id, ownerB.shop.id);
  assert.equal(getOwnerPilotFixture("unprovisioned"), null);
  assert.equal(getPilotStorefrontFixture("unknown"), null);
  assert.equal(pilotOwnerPath, "/pilot");
  assert.equal(pilotStorefrontPath(ownerA.shop.slug), "/order/pilot-staging-ice-cream");
  assert.throws(() => pilotStorefrontPath("../pilot"));
});

test("pickup timestamps include offsets and cutoff is exclusive", () => {
  assert.ok(pickupWindowSchema.safeParse(pickupWindow).success);
  assert.equal(pickupWindowSchema.safeParse({ ...pickupWindow, timezone: "not-a-zone" }).success, false);
  assert.equal(pickupWindowSchema.safeParse({ ...pickupWindow, endsAt: pickupWindow.startsAt }).success, false);
  assert.equal(pickupWindowSchema.safeParse({ ...pickupWindow, cutoffAt: pickupWindow.endsAt }).success, false);
  const cutoff = Date.parse(pickupWindow.cutoffAt);
  assert.equal(getPilotStorefrontFixture(ownerA.shop.slug, new Date(cutoff - 1))?.acceptingOrders, true);
  assert.equal(getPilotStorefrontFixture(ownerA.shop.slug, new Date(cutoff))?.acceptingOrders, false);
});

test("pickup status transitions allow only progression or early cancellation", () => {
  const orderId = ownerA.orders[0].id;
  const can = (expectedStatus: PilotOrderStatus, nextStatus: PilotOrderStatus) =>
    pilotOrderTransitionSchema.safeParse({ orderId, expectedStatus, nextStatus }).success;

  assert.ok(can("placed", "accepted") && can("accepted", "ready") && can("ready", "completed"));
  assert.ok(can("placed", "cancelled") && can("accepted", "cancelled"));
  assert.equal(can("placed", "ready"), false);
  assert.equal(can("ready", "cancelled"), false);
  assert.equal(can("completed", "ready"), false);
  assert.equal(can("cancelled", "placed"), false);
});

test("checkout accepts contact and one bounded quantity per item, not authoritative totals", () => {
  const line = { itemId: ownerA.menu[0].id, qty: 2, expectedUnitPriceCents: 800 };
  const input = {
    shopSlug: ownerA.shop.slug,
    lines: [line],
    customerName: "Example customer",
    customerPhone: "+12025550101",
    contactConsent: true,
    submissionKey: "50000000-0000-4000-8000-000000000001",
  };
  assert.ok(pilotCheckoutSchema.safeParse(input).success);
  for (const invalid of [
    { ...input, lines: [] },
    { ...input, lines: [line, line] },
    { ...input, lines: [{ ...line, qty: 100 }] },
    { ...input, contactConsent: false },
    { ...input, totalCents: 1 },
  ]) {
    assert.equal(pilotCheckoutSchema.safeParse(invalid).success, false);
  }
});
