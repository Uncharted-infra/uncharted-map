import { z } from "zod";
import { menuItemSchema, type MenuItem } from "./types";

const recipeSchema = z.object({
  itemId: z.string(),
  yieldUnits: z.number().int().positive(),
  ingredients: z.array(z.object({ name: z.string(), quantity: z.string(), costCents: z.number().int().nonnegative() })).min(1),
});
const receiptSchema = z.object({
  id: z.string(), shopId: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["completed", "cancelled"]), payment: z.enum(["card", "pickup"]),
  lines: z.array(z.object({ itemId: z.string(), quantity: z.number().int().positive(), unitPriceCents: z.number().int().nonnegative() })).min(1),
});
const fixtureSchema = z.object({
  shopId: z.string(), asOf: z.string(), currency: z.literal("USD"), timezone: z.literal("America/New_York"),
  menu: z.array(menuItemSchema), recipes: z.array(recipeSchema), receipts: z.array(receiptSchema),
});
export type FinanceDemo = z.infer<typeof fixtureSchema>;
export type FinancePeriod = "day" | "week" | "month";
type Receipt = z.infer<typeof receiptSchema>;

function dateAfter(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
function arrivalDate(date: string) {
  let next = date;
  for (let remaining = 2; remaining > 0;) {
    next = dateAfter(next, 1);
    const day = new Date(`${next}T12:00:00Z`).getUTCDay();
    if (day !== 0 && day !== 6) remaining--;
  }
  return next;
}
export function receiptTotal(receipt: Receipt) {
  return receipt.lines.reduce((total, line) => total + line.quantity * line.unitPriceCents, 0);
}
function receiptFee(receipt: Receipt) {
  return receipt.payment === "card" ? Math.round(receiptTotal(receipt) * 29 / 1000) + 30 : 0;
}

/** Deterministic, fictional history; deliberately includes one uncosted menu item. */
export function getFinanceDemo(shopId: string, menu: MenuItem[]): FinanceDemo {
  const items = menu.filter(item => item.shopId === shopId);
  const receipts: Receipt[] = [];
  for (let day = 0; day < 28 && items.length > 0; day++) {
    for (let order = 0; order < 3 + day % 4; order++) {
      receipts.push({
        id: `DEMO-${day + 1}-${order + 1}`, shopId, date: dateAfter("2026-11-02", day),
        status: day % 7 === 0 && order === 0 ? "cancelled" : "completed",
        payment: order % 2 === 0 ? "pickup" : "card",
        lines: [0, 1].map(offset => {
          const item = items[(day + order + offset) % items.length];
          return { itemId: item.id, quantity: 1 + (day + order + offset) % 3, unitPriceCents: item.priceCents };
        }),
      });
    }
  }
  return fixtureSchema.parse({
    shopId, asOf: "2026-11-29", currency: "USD", timezone: "America/New_York", menu: items, receipts,
    recipes: items.slice(0, -1).map((item, index) => ({
      itemId: item.id, yieldUnits: 20,
      ingredients: item.category === "ice_cream" ? [
        { name: "Milk and cream", quantity: "3 litres / batch", costCents: 1200 },
        { name: "Sugar", quantity: "500 g / batch", costCents: 100 },
        { name: "Flavor ingredients", quantity: "1 batch", costCents: 600 + index * 100 },
      ] : [
        { name: "Flour", quantity: "2 kg / batch", costCents: 800 },
        { name: "Butter", quantity: "1 kg / batch", costCents: 1200 },
        { name: "Sugar and finishing ingredients", quantity: "1 batch", costCents: 400 + index * 100 },
      ],
    })),
  });
}

export function financeReport(fixture: FinanceDemo, period: FinancePeriod) {
  const days = period === "day" ? 1 : period === "week" ? 7 : 28;
  const start = dateAfter(fixture.asOf, 1 - days);
  const receipts = fixture.receipts.filter(receipt => receipt.shopId === fixture.shopId && receipt.status === "completed" && receipt.date >= start && receipt.date <= fixture.asOf);
  const grossCents = receipts.reduce((total, receipt) => total + receiptTotal(receipt), 0);
  const feesCents = receipts.reduce((total, receipt) => total + receiptFee(receipt), 0);
  const items = fixture.menu.map(item => {
    const lines = receipts.flatMap(receipt => receipt.lines.filter(line => line.itemId === item.id));
    const units = lines.reduce((total, line) => total + line.quantity, 0);
    const salesCents = lines.reduce((total, line) => total + line.quantity * line.unitPriceCents, 0);
    const recipe = fixture.recipes.find(recipe => recipe.itemId === item.id);
    const recipeCents = recipe ? recipe.ingredients.reduce((total, ingredient) => total + ingredient.costCents, 0) : null;
    const unitCostCents = recipe && recipeCents !== null ? Math.round(recipeCents / recipe.yieldUnits) : null;
    const costCents = unitCostCents === null ? null : unitCostCents * units;
    const contributionCents = costCents === null ? null : salesCents - costCents;
    return { ...item, units, salesCents, recipe, recipeCents, unitCostCents, costCents, contributionCents, marginPercent: contributionCents === null || salesCents === 0 ? null : contributionCents / salesCents * 100 };
  }).sort((a, b) => b.salesCents - a.salesCents);
  const uncostedItems = items.filter(item => item.units > 0 && item.unitCostCents === null).length;
  const knownCostCents = items.reduce((total, item) => total + (item.costCents ?? 0), 0);
  const contributionCents = uncostedItems > 0 ? null : grossCents - knownCostCents;
  const daily = Array.from({ length: days }, (_, index) => {
    const date = dateAfter(start, index);
    const rows = receipts.filter(receipt => receipt.date === date);
    return { date, orders: rows.length, grossCents: rows.reduce((total, row) => total + receiptTotal(row), 0), feesCents: rows.reduce((total, row) => total + receiptFee(row), 0) };
  });
  const weekly = [];
  for (let index = 0; index < daily.length; index += 7) {
    const rows = daily.slice(index, index + 7);
    weekly.push({ date: rows[0].date, orders: rows.reduce((total, row) => total + row.orders, 0), grossCents: rows.reduce((total, row) => total + row.grossCents, 0), feesCents: rows.reduce((total, row) => total + row.feesCents, 0) });
  }
  const payouts = daily.flatMap(day => {
    const cards = receipts.filter(receipt => receipt.date === day.date && receipt.payment === "card");
    if (cards.length === 0) return [];
    const gross = cards.reduce((total, receipt) => total + receiptTotal(receipt), 0);
    const fees = cards.reduce((total, receipt) => total + receiptFee(receipt), 0);
    const arrival = arrivalDate(day.date);
    return [{ id: `po_demo_${day.date.replaceAll("-", "")}`, date: day.date, arrival, status: arrival <= fixture.asOf ? "Paid" : day.date === fixture.asOf ? "Pending" : "In transit", grossCents: gross, feesCents: fees, netCents: gross - fees, orderIds: cards.map(receipt => receipt.id) }];
  }).reverse();
  return {
    start, end: fixture.asOf, orders: receipts.length, grossCents, feesCents, netReceiptsCents: grossCents - feesCents,
    averageCents: receipts.length === 0 ? null : Math.round(grossCents / receipts.length), items, daily, weekly, payouts,
    knownCostCents, uncostedItems, contributionCents, marginPercent: contributionCents === null || grossCents === 0 ? null : contributionCents / grossCents * 100,
  };
}

export function financeSalesCsv(report: ReturnType<typeof financeReport>) {
  const quote = (value: string | number) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  return [
    ["Sample only", "Period start", "Period end", "Currency", "Item", "Units", "Gross cents", "Recipe cost cents per unit", "Ingredient contribution cents"],
    ...report.items.map(item => ["true", report.start, report.end, "USD", item.name, item.units, item.salesCents, item.unitCostCents ?? "Add recipe costs", item.contributionCents ?? "Unknown"]),
  ].map(row => row.map(quote).join(",")).join("\r\n");
}
