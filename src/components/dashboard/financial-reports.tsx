"use client";

import { useState } from "react";
import { Download, ReceiptText } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger, Alert, Button, Card, CardContent,
  CardDescription, CardHeader, CardTitle, Dialog, EmptyState, MetricCard, Price, Select, StatusBadge,
  Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow, Tabs, formatPrice,
} from "@/components/shared-kit/controls";
import { financeReport, financeSalesCsv, type FinanceDemo, type FinancePeriod } from "@/lib/data/finance-demo";

export function FinancialReports({ fixture }: { fixture: FinanceDemo }) {
  const [period, setPeriod] = useState<FinancePeriod>("week");
  const [grouping, setGrouping] = useState("daily");
  const [tab, setTab] = useState("sales");
  const [message, setMessage] = useState("");
  const report = financeReport(fixture, period);
  const chartRows = grouping === "weekly" ? report.weekly : report.daily;
  const cardGrossCents = report.payouts.reduce((total, payout) => total + payout.grossCents, 0);

  function exportSales() {
    const url = URL.createObjectURL(new Blob([financeSalesCsv(report)], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `uncharted-demo-sales-${report.start}-${report.end}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Sales CSV exported for the selected sample period. Missing recipe costs stay unknown.");
  }

  const salesPanel = <div className="grid min-w-0 gap-6">
    <Card className="min-w-0"><CardHeader><div className="flex flex-wrap items-end justify-between gap-4"><div><CardTitle>How the days add up</CardTitle><CardDescription>Gross sales before processing fees. Cancelled orders are excluded.</CardDescription></div><Select label="Group sales" value={grouping} onChange={event => setGrouping(event.target.value)} options={[{ value: "daily", label: "By day" }, { value: "weekly", label: "By 7-day block" }]} /></div></CardHeader><CardContent className="min-w-0">
      <figure aria-label={`Gross sample sales ${grouping === "weekly" ? "by 7-day block" : "by day"}, in USD. Exact values follow in the source table.`}>
        <div className="h-64 min-w-0"><ResponsiveContainer width="100%" height="100%" minWidth={0}><BarChart data={chartRows} accessibilityLayer margin={{ top: 12, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.15} />
          <XAxis dataKey="date" tickFormatter={value => String(value).slice(5)} tick={{ fontSize: 11, fill: "var(--foreground)" }} tickLine={false} />
          <YAxis width={55} tickFormatter={value => `$${Number(value) / 100}`} tick={{ fontSize: 11, fill: "var(--foreground)" }} tickLine={false} />
          <Tooltip formatter={value => [formatPrice(Number(value)), "Gross sales"]} contentStyle={{ border: "2px solid #000", borderRadius: 8, boxShadow: "4px 4px #000", color: "#000" }} cursor={{ fill: "var(--sand-deep)" }} />
          <Bar dataKey="grossCents" fill="var(--blue)" stroke="var(--border)" strokeWidth={2} isAnimationActive={false} />
        </BarChart></ResponsiveContainer></div>
        <figcaption className="mt-3 text-sm text-muted-foreground">{grouping === "weekly" ? "Consecutive seven-day blocks starting at the selected period’s first day; the final block can be shorter." : "Shop-local dates in America/New_York."} USD · fictional completed, paid orders.</figcaption>
      </figure>
      <Accordion className="mt-5"><AccordionItem value="source"><AccordionTrigger>Sales source table · exact chart values</AccordionTrigger><AccordionContent><Table><TableCaption>{grouping === "weekly" ? "Block starting date" : "Day"} · USD · same source as the chart</TableCaption><TableHeader><TableRow><TableHead>{grouping === "weekly" ? "Block starts" : "Date"}</TableHead><TableHead>Orders</TableHead><TableHead>Gross sales</TableHead></TableRow></TableHeader><TableBody>{chartRows.map(row => <TableRow key={row.date}><TableCell className="whitespace-nowrap">{row.date}</TableCell><TableCell>{row.orders}</TableCell><TableCell><Price cents={row.grossCents} /></TableCell></TableRow>)}</TableBody></Table></AccordionContent></AccordionItem></Accordion>
    </CardContent></Card>

    <Card className="min-w-0"><CardHeader><CardTitle>What sells. What it costs.</CardTitle><CardDescription>Sorted by gross sales for this period. Recipe costs are ingredients only, not full business costs.</CardDescription></CardHeader><CardContent className="min-w-0">
      <Table><TableCaption>USD · per-unit recipe costs · contribution = gross less ingredients</TableCaption><TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Units</TableHead><TableHead>Gross sales</TableHead><TableHead>Recipe / unit</TableHead><TableHead>Ingredient contribution</TableHead><TableHead>Ingredient margin</TableHead></TableRow></TableHeader><TableBody>
        {report.items.map((item, index) => <TableRow key={item.id}><TableCell className="min-w-40"><strong>{item.name}</strong>{index === 0 && item.units > 0 && <p className="mt-1"><StatusBadge tone="info">Best seller · sales</StatusBadge></p>}</TableCell><TableCell>{item.units}</TableCell><TableCell><Price cents={item.salesCents} /></TableCell><TableCell>{item.unitCostCents === null ? <span className="text-sm font-bold">Add recipe costs</span> : <Price cents={item.unitCostCents} />}</TableCell><TableCell>{item.contributionCents === null ? "Unknown" : <Price cents={item.contributionCents} />}</TableCell><TableCell>{item.marginPercent === null ? "—" : `${item.marginPercent.toFixed(1)}%`}</TableCell></TableRow>)}
      </TableBody></Table>
      <p className="mt-4 text-sm text-muted-foreground">Missing recipes do not mean zero cost. Recipe editing is not connected in this preview. Margins exclude labor, packaging, rent, tax and processing fees.</p>
      <Accordion className="mt-5">{report.items.map(item => <AccordionItem key={item.id} value={item.id}><AccordionTrigger>{item.name} · recipe source</AccordionTrigger><AccordionContent>{item.recipe && item.recipeCents !== null ? <div className="grid gap-3"><p>Sample batch yields {item.recipe.yieldUnits} items. Cost per unit is rounded to cents.</p><ul className="grid gap-2">{item.recipe.ingredients.map(ingredient => <li key={ingredient.name} className="flex flex-wrap justify-between gap-2"><span>{ingredient.name} · {ingredient.quantity}</span><Price cents={ingredient.costCents} /></li>)}</ul><p className="border-t-2 border-border pt-3"><Price cents={item.recipeCents} /> per batch ÷ {item.recipe.yieldUnits} = <Price cents={item.unitCostCents!} /> per item.</p></div> : <Alert title="Add recipe costs" tone="attention">No recipe is available for this item. Its ingredient contribution and margin are unknown; no zero cost has been assumed.</Alert>}</AccordionContent></AccordionItem>)}</Accordion>
    </CardContent></Card>
  </div>;

  const payoutsPanel = <div className="grid min-w-0 gap-6">
    <Alert title="Sample Stripe payouts, not a connected balance" tone="neutral">Only the sample card-paid orders belong here. Pay-at-pickup receipts are excluded. These are illustrative batches for the selected order dates, not a Stripe response or current payout promise.</Alert>
    <div className="grid gap-4 sm:grid-cols-3"><MetricCard label="Card receipts" value={formatPrice(cardGrossCents)} detail="Selected sample order dates" /><MetricCard label="Card processing fees" value={formatPrice(report.feesCents)} detail="Illustrative: 2.9% + $0.30 per card order" /><MetricCard label="Net sample payouts" value={formatPrice(cardGrossCents - report.feesCents)} detail="Includes pending and in-transit batches" /></div>
    <Card className="min-w-0"><CardHeader><CardTitle>From a card order to a payout</CardTitle><CardDescription>Statuses as of {fixture.asOf}. Arrival dates are examples, not guarantees.</CardDescription></CardHeader><CardContent className="min-w-0">
      {report.payouts.length === 0 ? <EmptyState title="No card batches in this period">Choose another sample period to see card payouts.</EmptyState> : <Table><TableCaption>USD · sample card batches · fees deducted before settlement</TableCaption><TableHeader><TableRow><TableHead>Order date</TableHead><TableHead>Status</TableHead><TableHead>Net amount</TableHead><TableHead>Detail</TableHead></TableRow></TableHeader><TableBody>{report.payouts.map(payout => <TableRow key={payout.id}>
        <TableCell className="whitespace-nowrap">{payout.date}</TableCell><TableCell><StatusBadge tone={payout.status === "Paid" ? "neutral" : payout.status === "Pending" ? "attention" : "info"}>{payout.status}</StatusBadge></TableCell><TableCell><Price cents={payout.netCents} /></TableCell><TableCell><Dialog triggerLabel={`Details · ${payout.date}`} title="Sample payout detail" description={`${payout.id} · ${payout.status} · not a live Stripe payout`}>
          <dl className="grid gap-4 text-sm"><div className="flex justify-between gap-3"><dt>Card receipts</dt><dd><Price cents={payout.grossCents} /></dd></div><div className="flex justify-between gap-3"><dt>Processing fees</dt><dd>−<Price cents={payout.feesCents} /></dd></div><div className="flex justify-between gap-3 border-t-2 border-border pt-3 font-bold"><dt>Net sample payout</dt><dd><Price cents={payout.netCents} /></dd></div><div><dt className="font-bold">{payout.status === "Paid" ? "Sample arrival" : "Expected sample arrival"}</dt><dd>{payout.arrival} · USD</dd></div><div><dt className="font-bold">Source orders · {payout.orderIds.length}</dt><dd className="mt-1 break-words font-mono text-xs">{payout.orderIds.join(", ")}</dd></div></dl><p className="text-sm text-muted-foreground">No refunds, disputes, reserves or additional fees are represented. Actual Stripe fees and settlement timing may differ.</p>
        </Dialog></TableCell>
      </TableRow>)}</TableBody></Table>}
    </CardContent></Card>
  </div>;

  const movementPanel = <div className="grid gap-6">
    <Alert title="Order-derived movement, not bank cash flow" tone="neutral">Completed sample orders are assumed paid. This includes card receipts and pay-at-pickup receipts, less estimated card fees. It excludes opening cash, refunds, rent, labor, tax remittance and all other bank activity. Plaid is not connected.</Alert>
    <Card className="min-w-0"><CardHeader><CardTitle>Receipts are not the same as profit</CardTitle><CardDescription>{report.start} — {report.end} · USD</CardDescription></CardHeader><CardContent className="grid gap-5">
      <dl className="grid gap-4"><div className="flex flex-wrap justify-between gap-2"><dt>Completed, paid order receipts</dt><dd><Price cents={report.grossCents} /></dd></div><div className="flex flex-wrap justify-between gap-2"><dt>Estimated card processing fees</dt><dd>−<Price cents={report.feesCents} /></dd></div><div className="flex flex-wrap justify-between gap-2 border-t-2 border-border pt-4 font-bold"><dt>Receipts after estimated fees</dt><dd><Price cents={report.netReceiptsCents} /></dd></div></dl>
      <p className="text-sm text-muted-foreground">This is order-level movement before settlement timing, not cash available in a bank account. Pay-at-pickup receipts are not included in Stripe payouts.</p>
      <div className="grid gap-3 border-t-2 border-border pt-5"><h3 className="font-bold">Ingredient usage is a separate cost estimate</h3><p>Known recipe ingredients used: <Price cents={report.knownCostCents} />{report.uncostedItems > 0 ? ` · excludes ${report.uncostedItems} uncosted item${report.uncostedItems === 1 ? "" : "s"}.` : "."}</p><p className="text-sm text-muted-foreground">Usage does not tell us when a supplier was paid. We do not subtract it as a bank withdrawal.</p>{report.uncostedItems > 0 ? <Alert title="Contribution after fees is unknown" tone="attention">Add the missing recipe costs before calculating a complete ingredient contribution.</Alert> : <p>Ingredient contribution after estimated fees: <Price cents={(report.contributionCents ?? 0) - report.feesCents} />. This is not profit.</p>}</div>
    </CardContent></Card>
  </div>;

  return <div className="grid min-w-0 gap-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest"><ReceiptText size={16} aria-hidden="true" />Owner-only reporting</p><h1 className="font-display text-3xl font-extrabold sm:text-4xl">Follow the money.</h1><p className="mt-2 text-muted-foreground">Sales, recipe costs and payouts. No pretend bank balance.</p></div><Button variant="neutral" onClick={exportSales}><Download size={16} />Export sales CSV</Button></header>
    <Alert title="Fictional report · no financial accounts connected" tone="neutral">Sample history from November 2–29, 2026. All amounts are USD, dates use America/New_York, and no live shop, Stripe or bank data is accessed.</Alert>
    <div className="flex flex-wrap items-end justify-between gap-4"><Select label="Report period" value={period} onChange={event => { setPeriod(event.target.value as FinancePeriod); setMessage(""); }} options={[{ value: "day", label: "Last sample day" }, { value: "week", label: "Last 7 sample days" }, { value: "month", label: "Last 28 sample days" }]} /><p className="font-mono text-xs font-bold">{report.start} — {report.end} · USD</p></div>
    {message && <p role="status" className="text-sm font-bold">{message}</p>}
    <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4"><MetricCard label="Gross sales" value={formatPrice(report.grossCents)} detail="Before fees · excludes tax and cancelled orders" /><MetricCard label="Average order" value={report.averageCents === null ? "—" : formatPrice(report.averageCents)} detail={`${report.orders} completed, paid sample orders`} /><MetricCard label="Ingredient contribution" value={report.contributionCents === null ? "Unknown" : formatPrice(report.contributionCents)} detail={report.uncostedItems > 0 ? `Add recipe costs for ${report.uncostedItems} selling item${report.uncostedItems === 1 ? "" : "s"}` : "Gross sales less recipe ingredients"} /><MetricCard label="Ingredient margin" value={report.marginPercent === null ? "—" : `${report.marginPercent.toFixed(1)}%`} detail="Requires all recipes · excludes overhead and fees" /></div>
    {report.orders === 0 ? <EmptyState title="No completed orders in this period">Try another sample period. No average order or margin is assumed.</EmptyState> : <Tabs className="min-w-0" label="Owner financial reports" value={tab} onValueChange={setTab} tabs={[{ value: "sales", label: "Sales & recipes", content: salesPanel }, { value: "payouts", label: "Stripe payouts", content: payoutsPanel }, { value: "movement", label: "Order cash movement", content: movementPanel }]} />}
  </div>;
}
