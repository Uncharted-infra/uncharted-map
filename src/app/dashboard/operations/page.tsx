import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, MetricCard, StatusBadge } from "@/components/shared-kit/controls";
import { getOperationsFixture } from "@/lib/data/role-operations";

export default function OperationsPage() {
  const operations = getOperationsFixture();
  return <div className="space-y-6">
    <div><h2 className="font-display text-2xl font-extrabold">Keep the counter moving.</h2><p className="mt-2 text-sm text-muted-foreground">Manager workspace · Fixed sample shift, not live shop data.</p></div>
    <div className="grid gap-4 sm:grid-cols-3"><MetricCard label="Ready for pickup" value={String(operations.ready)} detail="Orders in this sample queue" /><MetricCard label="In preparation" value={String(operations.preparing)} detail="Orders still being prepared" /><MetricCard label="Picked up" value={String(operations.pickedUp)} detail="Completed sample handoffs" /></div>
    <Card><CardHeader><CardTitle><h2>Start with the queue</h2></CardTitle></CardHeader><CardContent className="space-y-4"><p>Check what’s ready, review the items and move each order through pickup.</p><Link className="uc-nav-item" href="/dashboard/orders">Open orders →</Link></CardContent></Card>
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      <Card><CardHeader><CardTitle><h2>Stock needs attention</h2></CardTitle></CardHeader><CardContent className="space-y-4"><ul className="space-y-4">{operations.lowStock.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold">{item.ingredient}</span><StatusBadge tone="attention">{item.daysLeft} days left</StatusBadge></li>)}</ul><Link className="uc-nav-item" href="/dashboard/inventory">Review inventory →</Link></CardContent></Card>
      <Card><CardHeader><CardTitle><h2>Your operations tools</h2></CardTitle></CardHeader><CardContent className="space-y-3"><Link className="uc-nav-item" href="/dashboard/menu">Manage menu availability →</Link><Link className="uc-nav-item" href="/dashboard/operations/reports">View operational counts →</Link><p className="text-sm text-muted-foreground">Your workspace includes orders, menu and stock. Financial reporting and shop administration stay with the owner.</p></CardContent></Card>
    </div>
  </div>;
}
