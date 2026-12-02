import { z } from "zod";

// Isolated fictional design fixtures; never an auth policy or production data provider.
export const previewRoleSchema = z.enum(["owner", "manager", "staff"]);
export type PreviewRole = z.infer<typeof previewRoleSchema>;
export type PreviewState = "normal" | "loading" | "empty" | "error";
export const previewShop = { name: "Demo Creamery", owner: "Jordan Morgan", email: "owner@example.com", date: "Monday, 30 November 2026", currency: "USD" };

export const prototypeScreens = [
  { id: "owner", title: "Owner workspace", detail: "The whole shop: performance, actions and an assistant.", audience: "Owner" },
  { id: "manager", title: "Manager workspace", detail: "Run the shift without payouts or team administration.", audience: "Manager" },
  { id: "staff", title: "Counter workspace", detail: "Big pickup controls. No financial or team data.", audience: "Staff" },
  { id: "agent", title: "Ask Uncharted", detail: "Answers, evidence, ingredients, tool calls and approval.", audience: "Owner" },
  { id: "orders", title: "Orders", detail: "Find, inspect and move a fictional order through pickup.", audience: "Owner / manager" },
  { id: "pickup", title: "Pickup queue", detail: "Accept, prepare, ready and collect. Built for touch.", audience: "All roles" },
  { id: "menu", title: "Menu", detail: "Availability, prices and recipes in one place.", audience: "Owner / manager" },
  { id: "inventory", title: "Inventory", detail: "Ingredient levels, reorder points and recipe context.", audience: "Owner / manager" },
  { id: "reports", title: "Operational reports", detail: "Units, item mix and fulfillment — not owner finances.", audience: "Owner / manager" },
  { id: "finance", title: "Financial reporting", detail: "Sales, costs, margins, sample payouts and cash movement.", audience: "Owner" },
  { id: "admin", title: "Shop admin center", detail: "Profile, hours, team, roles, payouts, security and export.", audience: "Owner" },
  { id: "auth", title: "Auth and verification", detail: "Login, sign-up, magic links, two-step verification and recovery.", audience: "Guest" },
  { id: "onboarding", title: "Shop onboarding", detail: "Shop details, sample menu import and review.", audience: "New owner" },
  { id: "shop", title: "Shop menu", detail: "A labeled customer-ordering prototype, not a marketplace.", audience: "Customer prototype" },
  { id: "cart", title: "Cart", detail: "Quantities, totals, sold-out handling and an empty state.", audience: "Customer prototype" },
  { id: "checkout", title: "Checkout", detail: "Pickup details and simulated confirmation. No card collection.", audience: "Customer prototype" },
  { id: "access", title: "Permission state", detail: "A clear way back when a role cannot use a screen.", audience: "Manager / staff" },
] as const;
export type PrototypeScreen = (typeof prototypeScreens)[number]["id"];
export const prototypePath = (screen: PrototypeScreen, role: PreviewRole = "owner") => `/design-system/screens/${screen}?role=${role}`;
export const previewHome = (role: PreviewRole): PrototypeScreen => role;
export function canPreview(role: PreviewRole, screen: PrototypeScreen): boolean {
  if (["agent", "finance", "admin", "onboarding"].includes(screen)) return role === "owner";
  if (["orders", "menu", "inventory", "reports"].includes(screen)) return role !== "staff";
  return true;
}

const itemSchema = z.object({ id: z.string(), name: z.string(), description: z.string(), priceCents: z.number().int().positive(), costCents: z.number().int().nonnegative(), available: z.boolean(), art: z.enum(["red", "blue", "sand", "ink"]), ingredients: z.string() });
export const previewMenu = z.array(itemSchema).parse([
  { id: "strawberry", name: "Strawberry shortcake", description: "Vanilla sponge, strawberry compote, whipped cream.", priceCents: 1800, costCents: 610, available: true, art: "red", ingredients: "Flour 120g · strawberries 80g · cream 60ml" },
  { id: "vanilla", name: "Vanilla bean pint", description: "Slow-churned vanilla with a little sea salt.", priceCents: 1200, costCents: 390, available: true, art: "blue", ingredients: "Milk 200ml · cream 100ml · vanilla 2g" },
  { id: "cookies", name: "Chocolate cookie box", description: "Six crisp-edged cookies, soft in the middle.", priceCents: 1600, costCents: 520, available: true, art: "sand", ingredients: "Flour 200g · chocolate 100g · butter 80g" },
  { id: "cake", name: "Celebration cake", description: "A little more joy. Available again tomorrow.", priceCents: 2800, costCents: 1040, available: false, art: "ink", ingredients: "Flour 400g · cream 200ml · butter 160g" },
]);
export type PreviewItem = z.infer<typeof itemSchema>;
export const previewInventory = [
  { id: "cream", name: "Heavy cream", quantity: 3.2, minimum: 5, unit: "liters", detail: "Used by shortcake and vanilla pints" },
  { id: "berries", name: "Strawberries", quantity: 1.4, minimum: 2, unit: "kg", detail: "Used by strawberry shortcake" },
  { id: "flour", name: "All-purpose flour", quantity: 12, minimum: 5, unit: "kg", detail: "Used by cakes and cookies" },
  { id: "chocolate", name: "Dark chocolate", quantity: 4.8, minimum: 2, unit: "kg", detail: "Used by chocolate cookie boxes" },
];
export function previewReorderAdvice({ quantity, minimum, unit }: { quantity: number; minimum: number; unit: string }): string {
  return quantity < minimum ? `Order at least ${Number((minimum - quantity).toFixed(1))} ${unit} to reach the reorder point` : "No reorder needed";
}

export const previewTeam = [
  { id: "owner", name: "Jordan Morgan", email: "owner@example.com", role: "Owner", status: "Active" },
  { id: "manager", name: "Alex Kim", email: "manager@example.com", role: "Manager", status: "Active" },
  { id: "staff", name: "Sam Taylor", email: "staff@example.com", role: "Staff", status: "Active" },
];
export type PreviewOrderStatus = "placed" | "accepted" | "ready" | "completed" | "cancelled";
export type CartLine = { id: string; quantity: number };
export type PreviewOrder = { id: string; customer: string; time: string; status: PreviewOrderStatus; lines: CartLine[] };
export const previewOrders: PreviewOrder[] = [
  { id: "DEMO-1042", customer: "Maya R.", time: "12:15", status: "ready", lines: [{ id: "strawberry", quantity: 1 }] },
  { id: "DEMO-1043", customer: "Alex K.", time: "12:25", status: "accepted", lines: [{ id: "vanilla", quantity: 2 }] },
  { id: "DEMO-1044", customer: "Sam T.", time: "12:30", status: "placed", lines: [{ id: "cookies", quantity: 1 }] },
  { id: "DEMO-1045", customer: "Robin L.", time: "11:50", status: "completed", lines: [{ id: "cake", quantity: 1 }] },
  { id: "DEMO-1046", customer: "Jamie P.", time: "11:45", status: "cancelled", lines: [{ id: "strawberry", quantity: 2 }] },
];
export const orderStatusLabels: Record<PreviewOrderStatus, string> = { placed: "New", accepted: "Preparing", ready: "Ready", completed: "Collected", cancelled: "Cancelled" };
export const nextOrderStatus: Partial<Record<PreviewOrderStatus, PreviewOrderStatus>> = { placed: "accepted", accepted: "ready", ready: "completed" };
export const orderActionLabels: Partial<Record<PreviewOrderStatus, string>> = { placed: "Accept order", accepted: "Mark ready", ready: "Mark collected" };

export function setCartQuantity(cart: CartLine[], id: string, quantity: number): CartLine[] {
  const item = previewMenu.find(item => item.id === id);
  if (!item?.available || !Number.isFinite(quantity)) return cart;
  const bounded = Math.max(0, Math.min(12, Math.trunc(quantity)));
  return [...cart.filter(line => line.id !== id), ...(bounded ? [{ id, quantity: bounded }] : [])];
}
export function cartTotals(cart: CartLine[]) {
  const subtotalCents = cart.reduce((sum, line) => sum + (previewMenu.find(item => item.id === line.id)?.priceCents ?? 0) * line.quantity, 0);
  const taxCents = Math.round(subtotalCents * 0.08);
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}
export function advancePreviewOrder(orders: PreviewOrder[], id: string): PreviewOrder[] {
  return orders.map(order => order.id === id && nextOrderStatus[order.status] ? { ...order, status: nextOrderStatus[order.status]! } : order);
}

export const previewSales = Array.from({ length: 28 }, (_, day) => {
  const date = new Date(Date.UTC(2026, 10, 2 + day)).toISOString().slice(0, 10);
  return previewMenu.map((item, index) => ({ date, itemId: item.id, quantity: (day % 7 + 1) * 2 + (index + 1) * 3, priceCents: item.priceCents, costCents: item.costCents, orders: day % 3 + index + 2 }));
}).flat();
export type ReportPeriod = "day" | "week" | "month";
export function financialSummary(period: ReportPeriod) {
  const days = period === "day" ? 1 : period === "week" ? 7 : 28;
  const dates = [...new Set(previewSales.map(row => row.date))].slice(-days);
  const rows = previewSales.filter(row => dates.includes(row.date));
  const grossCents = rows.reduce((sum, row) => sum + row.quantity * row.priceCents, 0);
  const costCents = rows.reduce((sum, row) => sum + row.quantity * row.costCents, 0);
  const orders = rows.reduce((sum, row) => sum + row.orders, 0);
  const feesCents = Math.round(grossCents * 0.029) + orders * 30;
  return {
    dates, rows, grossCents, costCents, orders, feesCents,
    averageCents: Math.round(grossCents / orders),
    contributionCents: grossCents - costCents,
    marginPercent: (grossCents - costCents) / grossCents * 100,
    netReceiptsCents: grossCents - feesCents,
    daily: dates.map(date => ({ date, grossCents: rows.filter(row => row.date === date).reduce((sum, row) => sum + row.quantity * row.priceCents, 0) })),
    items: previewMenu.map(item => ({ ...item, units: rows.filter(row => row.itemId === item.id).reduce((sum, row) => sum + row.quantity, 0) })),
  };
}
