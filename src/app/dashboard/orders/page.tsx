import {
  Card,
  CardContent,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared-kit/controls";
import { getDashboardOrders, type DashboardOrder } from "@/lib/data/dashboard-orders";

const STATUS_TONES = {
  Ready: "info",
  Preparing: "attention",
  "Picked up": "neutral",
} as const satisfies Record<DashboardOrder["status"], string>;

export default function OrdersPage() {
  const { todayOrderCount, preparingCount, orders } = getDashboardOrders();

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <p className="font-mono text-xs font-bold text-muted-foreground">
        Demo snapshot · Today <span className="text-foreground">{todayOrderCount} orders</span> ·{" "}
        <span className="text-foreground">{preparingCount} preparing</span>
      </p>
      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="px-0">
          <div role="region" aria-label="Pickup orders table, scroll horizontally for all columns" tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 [&>div]:overflow-visible">
          <Table className="min-w-[680px] border-0" aria-label="Today's pickup orders">
            <TableHeader>
              <TableRow className="bg-sand-deep">
                <TableHead scope="col" className="font-mono text-xs font-bold uppercase">
                  <span aria-hidden="true">#</span><span className="sr-only">Order number</span>
                </TableHead>
                <TableHead scope="col" className="font-mono text-xs font-bold uppercase">Customer</TableHead>
                <TableHead scope="col" className="font-mono text-xs font-bold uppercase">Items</TableHead>
                <TableHead scope="col" className="font-mono text-xs font-bold uppercase">Pickup</TableHead>
                <TableHead scope="col" className="text-right font-mono text-xs font-bold uppercase">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id} className="h-14">
                  <TableCell className="font-mono text-xs font-bold">{order.id}</TableCell>
                  <TableCell className="font-medium">{order.customer}</TableCell>
                  <TableCell className="text-muted-foreground">{order.items}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs font-bold text-muted-foreground">{order.pickup}</TableCell>
                  <TableCell className="text-right">
                    <StatusBadge tone={STATUS_TONES[order.status]}>
                      {order.status}
                    </StatusBadge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
