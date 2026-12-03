import { test } from "node:test";
import assert from "node:assert/strict";
import { advancePreviewOrder, canPreview, cartTotals, financialSummary, previewHome, previewInventory, previewMenu, previewOrders, previewReorderAdvice, previewRoleSchema, previewSales, setCartQuantity, type PreviewRole } from "../src/lib/data/design-prototype";

test("cart quantities are immutable, bounded and unavailable items cannot be added", () => {
  const original = [{ id: "vanilla", quantity: 1 }];
  const added = setCartQuantity(original, "strawberry", 2);
  assert.deepEqual(original, [{ id: "vanilla", quantity: 1 }]);
  assert.equal(added.find(line => line.id === "strawberry")?.quantity, 2);
  assert.deepEqual(setCartQuantity(added, "cake", 1), added);
  assert.deepEqual(setCartQuantity(added, "missing", 1), added);
  assert.deepEqual(setCartQuantity(added, "vanilla", Number.NaN), added);
  assert.equal(setCartQuantity(added, "vanilla", 100).find(line => line.id === "vanilla")?.quantity, 12);
  assert.equal(setCartQuantity(added, "vanilla", 2.8).find(line => line.id === "vanilla")?.quantity, 2);
  assert.equal(setCartQuantity(added, "vanilla", -2).some(line => line.id === "vanilla"), false);
});

test("checkout totals use integer cents and the displayed illustrative tax", () => {
  assert.deepEqual(cartTotals([{ id: "strawberry", quantity: 2 }, { id: "vanilla", quantity: 1 }]), { subtotalCents: 4800, taxCents: 384, totalCents: 5184 });
  assert.deepEqual(cartTotals([]), { subtotalCents: 0, taxCents: 0, totalCents: 0 });
  assert.deepEqual(cartTotals([{ id: "cookies", quantity: 1 }]), { subtotalCents: 1600, taxCents: 128, totalCents: 1728 });
});

test("pickup transitions only advance the selected order and terminal states remain terminal", () => {
  const original = structuredClone(previewOrders);
  let orders = advancePreviewOrder(previewOrders, "DEMO-1044");
  assert.equal(orders.find(order => order.id === "DEMO-1044")?.status, "accepted");
  orders = advancePreviewOrder(orders, "DEMO-1044");
  assert.equal(orders.find(order => order.id === "DEMO-1044")?.status, "ready");
  orders = advancePreviewOrder(orders, "DEMO-1044");
  assert.equal(orders.find(order => order.id === "DEMO-1044")?.status, "completed");
  assert.deepEqual(advancePreviewOrder(orders, "DEMO-1044"), orders);
  assert.deepEqual(advancePreviewOrder(orders, "DEMO-1046"), orders);
  assert.deepEqual(advancePreviewOrder(orders, "missing"), orders);
  assert.deepEqual(previewOrders, original);
});

test("visual role specimens withhold owner-only screens; these are not an auth policy", () => {
  for (const role of ["manager", "staff"] as PreviewRole[]) {
    for (const screen of ["agent", "finance", "admin", "onboarding"] as const) assert.equal(canPreview(role, screen), false);
    assert.equal(previewHome(role), role);
  }
  for (const screen of ["orders", "menu", "inventory", "reports"] as const) {
    assert.equal(canPreview("manager", screen), true);
    assert.equal(canPreview("staff", screen), false);
  }
  assert.equal(canPreview("staff", "pickup"), true);
  assert.equal(canPreview("owner", "finance"), true);
  assert.equal(previewRoleSchema.safeParse("superadmin").success, false);
  assert.equal(previewRoleSchema.safeParse(["owner"]).success, false);
});

test("report periods reconcile charts, item rows, margins and the sample payout", () => {
  for (const [period, days] of [["day", 1], ["week", 7], ["month", 28]] as const) {
    const report = financialSummary(period);
    assert.equal(report.daily.length, days);
    assert.equal(report.dates.at(-1), "2026-11-29");
    assert.equal(report.daily.reduce((sum, day) => sum + day.grossCents, 0), report.grossCents);
    assert.equal(report.items.reduce((sum, item) => sum + item.units * item.priceCents, 0), report.grossCents);
    assert.equal(report.items.reduce((sum, item) => sum + item.units * item.costCents, 0), report.costCents);
    assert.equal(report.costCents + report.contributionCents, report.grossCents);
    assert.equal(report.netReceiptsCents + report.feesCents, report.grossCents);
    assert.ok(report.marginPercent > 0 && report.marginPercent < 100);
    assert.ok(Number.isInteger(report.grossCents) && Number.isInteger(report.feesCents));
  }
  assert.equal(previewSales.length, 28 * previewMenu.length);
  assert.equal(financialSummary("month").grossCents, financialSummary("week").grossCents * 4);
});

test("reorder advice follows edited counts and reorder points, including fractional gaps", () => {
  const flour = previewInventory.find(item => item.id === "flour")!;
  assert.equal(previewReorderAdvice(flour), "No reorder needed");
  assert.equal(previewReorderAdvice({ ...flour, quantity: 1 }), "Order at least 4 kg to reach the reorder point");
  assert.equal(previewReorderAdvice({ ...flour, minimum: 15 }), "Order at least 3 kg to reach the reorder point");
  assert.equal(previewReorderAdvice({ ...flour, quantity: 5 }), "No reorder needed");
  assert.equal(previewReorderAdvice({ ...flour, quantity: 1.4, minimum: 2 }), "Order at least 0.6 kg to reach the reorder point");
  assert.equal(previewReorderAdvice({ ...flour, quantity: 8, minimum: 2 }), "No reorder needed");
});
