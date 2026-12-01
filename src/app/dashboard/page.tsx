import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getOverviewFixture } from "@/lib/data/dashboard-overview";
import { cn } from "@/lib/utils";

const STAT_FILLS = [
  "bg-main text-foreground",
  "bg-blue",
  "bg-secondary-background",
  "bg-sand-deep",
];

export default function DashboardPage() {
  const overview = getOverviewFixture();

  return (
    <div className="flex flex-col gap-6">
      <p className="text-xs text-muted-foreground">Fixed demo snapshot · USD · Changes vs previous 7 days</p>
      <div className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {overview.stats.map((stat, index) => (
          <Card key={stat.label} size="sm" className={cn("min-w-0", STAT_FILLS[index])}>
            <CardContent>
              <p className="font-mono text-xs font-bold uppercase">{stat.label}</p>
              <p className={cn("mt-1 break-words font-bold tabular-nums", index === 3 ? "font-display text-2xl leading-8" : "font-mono text-[32px] leading-10")}>
                {stat.value}
              </p>
              {stat.delta && <p className="font-mono text-xs font-bold">{stat.delta}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-mono text-xs font-bold uppercase tracking-wide">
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
          <details>
            <summary className="w-fit cursor-pointer py-3 text-sm font-bold underline focus-visible:outline-2 focus-visible:outline-offset-2">View chart data</summary>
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
          </details>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <Card className="min-w-0 gap-0 overflow-hidden py-0">
          <CardHeader className="border-b-2 border-border bg-sand-deep py-4">
            <CardTitle className="font-mono text-xs font-bold uppercase tracking-wide">
              <h2>Top items</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <Table className="border-0" containerProps={{ role: "region", "aria-label": "Top items table, scroll horizontally for all columns", tabIndex: 0, className: "focus-visible:outline-2 focus-visible:-outline-offset-2" }}>
              <caption className="sr-only">Top items: item name, units sold, and revenue.</caption>
              <TableHeader className="sr-only">
                <TableRow>
                  <TableHead scope="col">Item</TableHead>
                  <TableHead scope="col">Units sold</TableHead>
                  <TableHead scope="col">Revenue</TableHead>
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
          </CardContent>
        </Card>

        <Card className="min-w-0 gap-0 overflow-hidden py-0">
          <CardHeader className="border-b-2 border-border bg-sand-deep py-4">
            <CardTitle className="font-mono text-xs font-bold uppercase tracking-wide">
              <h2>Reorder soon</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-4 py-6">
              {overview.reorderSoon.map((item) => (
                <li key={item.name} className="flex items-center justify-between gap-2 text-sm font-medium">
                  <span>{item.name}</span>
                  <Badge variant={item.daysLeft <= 2 ? "default" : "neutral"} className="px-2 py-0 font-mono font-bold text-foreground">
                    {item.daysLeft} days
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
