import { Accordion, AccordionContent, AccordionItem, AccordionTrigger, Card, CardContent, CardHeader, CardTitle, MetricCard, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared-kit/controls";
import { getOverviewFixture } from "@/lib/data/dashboard-overview";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const overview = getOverviewFixture();

  return (
    <div className="@container flex flex-col gap-6">
      <p className="text-xs text-muted-foreground">Fixed demo snapshot · USD · Changes vs previous 7 days</p>
      <div className="grid min-w-0 grid-cols-1 gap-6 @min-[28rem]:grid-cols-2 @min-[60rem]:grid-cols-4 [&>article]:min-w-0 [&_.uc-metric-value]:[overflow-wrap:anywhere]">
        {overview.stats.map((stat) => (
          <MetricCard key={stat.label} label={stat.label} value={stat.value} detail={stat.delta ? `${stat.delta} vs previous 7 days` : "Fixed demo snapshot"} />
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-2xl leading-8 font-extrabold">
            <h2>Revenue by day</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">Illustrative revenue index, not dollar amounts. Monday–Sunday.</p>
          <div className="flex h-32 items-end gap-2" role="img" aria-label={overview.revenue.map((day) => `${day.day}: ${day.relativeRevenue} relative revenue`).join(", ")}>
            {overview.revenue.map((day, index) => (
              <div key={day.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" aria-hidden="true">
                <div
                  className={cn(
                    "w-full rounded-t-base border-2 border-border",
                    index === overview.revenue.length - 1 ? "bg-main" : "bg-blue",
                  )}
                  style={{ height: `${day.relativeRevenue}%` }}
                />
                <span className="font-mono text-xs font-bold">{day.day}</span>
              </div>
            ))}
          </div>
          <Accordion>
            <AccordionItem>
              <AccordionTrigger>View chart data</AccordionTrigger>
              <AccordionContent className="p-0">
            <Table aria-label="Relative daily revenue index">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Day</TableHead>
                  <TableHead scope="col" className="text-right">Revenue index</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview.revenue.map((day) => (
                  <TableRow key={day.day} className="h-14">
                    <TableCell>{day.day}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{day.relativeRevenue}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-6 @min-[48rem]:grid-cols-2">
        <Card className="min-w-0 gap-0 overflow-hidden py-0">
          <CardHeader className="border-b-2 border-border bg-sand-deep py-4">
            <CardTitle className="font-display text-2xl leading-8 font-extrabold">
              <h2>Top items</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <div role="region" aria-label="Top items table, scroll horizontally for all columns" tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 [&>div]:overflow-visible">
            <Table className="border-0">
              <caption className="sr-only">Top items: item name, units sold, and revenue.</caption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Item</TableHead>
                  <TableHead scope="col" className="text-right">Units sold</TableHead>
                  <TableHead scope="col" className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview.topItems.map((item) => (
                  <TableRow key={item.name} className="h-14">
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-right font-mono text-sm font-bold tabular-nums">{item.units}</TableCell>
                    <TableCell className="text-right font-mono text-sm font-bold tabular-nums">{item.revenue}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 gap-0 overflow-hidden py-0">
          <CardHeader className="border-b-2 border-border bg-sand-deep py-4">
            <CardTitle className="font-display text-2xl leading-8 font-extrabold">
              <h2>Reorder soon</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-4 py-6">
              {overview.reorderSoon.map((item) => (
                <li key={item.name} className="flex items-center justify-between gap-2 text-sm font-medium">
                  <span>{item.name}</span>
                  <StatusBadge tone={item.daysLeft <= 2 ? "attention" : "neutral"}>
                    {item.daysLeft} days
                  </StatusBadge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
