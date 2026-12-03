import assert from "node:assert/strict";
import test from "node:test";
import { financeReport, financeSalesCsv, getFinanceDemo, receiptTotal } from "./finance-demo";
import { seedMenuItems } from "./shops-seed";

test("owner report excludes cancelled and out-of-period orders and reconciles dollars to items and days", () => {
  const fixture = getFinanceDemo("shop-butter-rye", seedMenuItems);
  const report = financeReport(fixture, "week");
  assert.equal(report.start, "2026-11-23");
  assert.equal(report.end, "2026-11-29");
  const receipts = fixture.receipts.filter(row => row.date >= report.start && row.status === "completed");
  assert.equal(report.orders, receipts.length);
  assert.equal(report.grossCents, receipts.reduce((sum, row) => sum + receiptTotal(row), 0));
  assert.equal(report.items.reduce((sum, item) => sum + item.salesCents, 0), report.grossCents);
  assert.equal(report.daily.reduce((sum, day) => sum + day.grossCents, 0), report.grossCents);
  assert.equal(report.weekly.reduce((sum, week) => sum + week.grossCents, 0), report.grossCents);
  assert.equal(report.averageCents, Math.round(report.grossCents / report.orders));
});

test("sample Stripe payouts include cards only and fees reconcile at order level", () => {
  const fixture = getFinanceDemo("shop-butter-rye", seedMenuItems);
  const report = financeReport(fixture, "month");
  const cards = fixture.receipts.filter(row => row.status === "completed" && row.payment === "card");
  assert.equal(report.payouts.reduce((sum, payout) => sum + payout.grossCents, 0), cards.reduce((sum, row) => sum + receiptTotal(row), 0));
  assert.equal(report.feesCents, cards.reduce((sum, row) => sum + Math.round(receiptTotal(row) * 0.029) + 30, 0));
  assert.equal(report.payouts.reduce((sum, payout) => sum + payout.feesCents, 0), report.feesCents);
  for (const payout of report.payouts) {
    assert.equal(payout.netCents, payout.grossCents - payout.feesCents);
    assert.ok(payout.status !== "Paid" || payout.arrival <= fixture.asOf);
  }
});

test("missing recipes stay unknown rather than producing zero costs or complete margins", () => {
  const fixture = getFinanceDemo("shop-butter-rye", seedMenuItems);
  const report = financeReport(fixture, "week");
  const missing = report.items.find(item => item.unitCostCents === null)!;
  assert.ok(missing.units > 0);
  assert.equal(missing.contributionCents, null);
  assert.equal(missing.marginPercent, null);
  assert.equal(report.contributionCents, null);
  assert.equal(report.marginPercent, null);
  assert.match(financeSalesCsv(report), /Add recipe costs/);
  const full = financeReport({ ...fixture, recipes: [...fixture.recipes, { ...fixture.recipes[0], itemId: missing.id }] }, "week");
  assert.equal(full.contributionCents, full.grossCents - full.knownCostCents);
});

test("empty financial history has no made-up average or margin", () => {
  const fixture = getFinanceDemo("shop-butter-rye", seedMenuItems);
  const report = financeReport({ ...fixture, receipts: [] }, "day");
  assert.equal(report.orders, 0);
  assert.equal(report.averageCents, null);
  assert.equal(report.marginPercent, null);
  assert.deepEqual(report.payouts, []);
});
