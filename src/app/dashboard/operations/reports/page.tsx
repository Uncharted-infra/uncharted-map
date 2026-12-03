import { Card, CardContent, CardHeader, CardTitle, MetricCard, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared-kit/controls";
import { getOperationsFixture } from "@/lib/data/role-operations";

export default function OperationsReportsPage() {
  const operations = getOperationsFixture();
  return <div className="space-y-6">
    <p className="text-sm text-muted-foreground">Operational counts only · Fictional snapshots, not live reports.</p>
    <h2 className="font-display text-2xl font-extrabold">Pickup fulfilment · sample shift</h2>
    <div className="grid gap-4 sm:grid-cols-3"><MetricCard label="Queue orders" value={String(operations.orders.length)} detail="All orders in the sample shift" /><MetricCard label="Handed off" value={String(operations.pickedUp)} detail="Picked up in the fixed snapshot" /><MetricCard label="Still to fulfil" value={String(operations.ready + operations.preparing)} detail="Preparing or ready for pickup" /></div>
    <Card><CardHeader><CardTitle><h2>Item volume · sample 7 days</h2></CardTitle></CardHeader><CardContent className="px-0"><Table aria-label="Item volume for sample seven days"><TableHeader><TableRow><TableHead scope="col">Item</TableHead><TableHead scope="col" className="text-right">Units</TableHead></TableRow></TableHeader><TableBody>{operations.itemVolumes.map(item => <TableRow key={item.name}><TableCell className="whitespace-normal font-medium">{item.name}</TableCell><TableCell className="text-right font-mono font-bold">{item.units}</TableCell></TableRow>)}</TableBody></Table></CardContent></Card>
    <p className="text-sm text-muted-foreground">Shift counts and seven-day volumes use separate fixed fixtures. Page-only order updates do not change this report.</p>
  </div>;
}
