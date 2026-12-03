import assert from "node:assert/strict";
import test from "node:test";
import { getDashboardOrders, restorePickupPreview, serializePickupPreview } from "./dashboard-orders";

test("pickup status survives restoring a tab snapshot without changing fixture details", () => {
  const initial = getDashboardOrders().orders;
  const completed = initial.map(order => order.id === "#1042" ? { ...order, status: "Picked up" as const } : order);
  const snapshot = serializePickupPreview(completed);
  const restored = restorePickupPreview(snapshot);
  assert.deepEqual(restored, completed);
  assert.equal(restored.find(order => order.id === "#1042")?.pickup, "9:15 AM");
  assert.equal(initial.find(order => order.id === "#1042")?.status, "Ready");
  assert.doesNotMatch(snapshot, /Maya|9:15|crinkle/);
  assert.deepEqual(restorePickupPreview(serializePickupPreview(initial)), initial);
});

test("invalid pickup snapshots recover the sample queue, while unknown order IDs are ignored", () => {
  for (const snapshot of [null, "{", "null", "[]", '{"#1042":"unknown"}', '{"#1042":{"status":"Picked up"}}']) {
    assert.deepEqual(restorePickupPreview(snapshot), getDashboardOrders().orders);
  }
  const restored = restorePickupPreview('{"#1042":"Picked up","#9999":"Ready"}');
  assert.equal(restored.length, getDashboardOrders().orders.length);
  assert.equal(restored.find(order => order.id === "#1042")?.status, "Picked up");
  assert.equal(restored.find(order => order.id === "#9999"), undefined);
});
