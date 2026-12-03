import { z } from "zod";

const dashboardOrderSchema = z.object({
  id: z.string(),
  customer: z.string(),
  items: z.string(),
  pickup: z.string(),
  status: z.enum(["Ready", "Preparing", "Picked up"]),
});

export type DashboardOrder = z.infer<typeof dashboardOrderSchema>;

// Design-only fixture snapshot from Dashboard / Orders, Figma frame 7:2.
const orders = z.array(dashboardOrderSchema).parse([
  { id: "#1042", customer: "Maya", items: "2× crinkle, 1× tart", pickup: "9:15 AM", status: "Ready" },
  { id: "#1041", customer: "Jordan", items: "1× croissant box", pickup: "9:30 AM", status: "Ready" },
  { id: "#1040", customer: "Priya", items: "6× cupcakes", pickup: "10:00 AM", status: "Preparing" },
  { id: "#1039", customer: "Sam", items: "1× key lime pie", pickup: "10:15 AM", status: "Preparing" },
  { id: "#1038", customer: "Alex", items: "3× cookies, 1× brownie", pickup: "10:30 AM", status: "Preparing" },
  { id: "#1037", customer: "Nina", items: "1× birthday cake", pickup: "11:00 AM", status: "Picked up" },
  { id: "#1036", customer: "Chris", items: "2× croissant, 1× coffee cake", pickup: "11:15 AM", status: "Picked up" },
  { id: "#1035", customer: "Taylor", items: "4× donuts", pickup: "11:30 AM", status: "Picked up" },
]);

export function getDashboardOrders() {
  return {
    todayOrderCount: 38,
    preparingCount: orders.filter((order) => order.status === "Preparing").length,
    orders,
  };
}

const pickupPreviewSchema = z.record(z.string(), dashboardOrderSchema.shape.status);

export function restorePickupPreview(snapshot: string | null): DashboardOrder[] {
  if (snapshot) {
    try {
      const parsed = pickupPreviewSchema.safeParse(JSON.parse(snapshot));
      if (parsed.success) return orders.map(order => ({ ...order, status: parsed.data[order.id] ?? order.status }));
    } catch { /* An invalid demo snapshot falls back to the fixture. */ }
  }
  return orders;
}

export function serializePickupPreview(current: DashboardOrder[]): string {
  return JSON.stringify(Object.fromEntries(current.map(order => [order.id, order.status])));
}
