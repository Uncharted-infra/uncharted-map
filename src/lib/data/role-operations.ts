import { getDashboardOrders, type DashboardOrder } from "./dashboard-orders";
import { getOverviewFixture } from "./dashboard-overview";
import { getInventoryDemo } from "./inventory-demo";

export type PickupStatus = DashboardOrder["status"];

export function nextPickupStatus(status: PickupStatus): PickupStatus | null {
  return status === "Preparing" ? "Ready" : status === "Ready" ? "Picked up" : null;
}

export function getOperationsFixture() {
  const { orders } = getDashboardOrders();
  return {
    ready: orders.filter(order => order.status === "Ready").length,
    preparing: orders.filter(order => order.status === "Preparing").length,
    pickedUp: orders.filter(order => order.status === "Picked up").length,
    orders,
    lowStock: getInventoryDemo().items.filter(item => item.reorder),
    // Only operational volumes cross into manager reporting, never money fields.
    itemVolumes: getOverviewFixture().topItems.map(({ name, units }) => ({ name, units })),
  };
}
