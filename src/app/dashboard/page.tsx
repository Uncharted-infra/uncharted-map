import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getOverviewFixture } from "@/lib/data/dashboard-overview";
import { cn } from "@/lib/utils";

const STAT_FILLS = [
  "bg-main text-main-foreground",
  "bg-blue",
  "bg-secondary-background",
  "bg-sand-deep",
];

export default function DashboardPage() {
  const overview = getOverviewFixture();

  return (
    <div className="flex flex-col gap-4">
      <div className="grid min-w-0 grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4">
        {overview.stats.map((stat, index) => (
          <Card key={stat.label} size="sm" className={cn("min-w-0", STAT_FILLS[index])}>
            <CardContent>
              <p className="font-mono text-[11px] font-bold uppercase">{stat.label}</p>
              <p className="mt-1 truncate font-display text-2xl font-extrabold" title={stat.value}>
                {stat.value}
              </p>
              {stat.delta && <p className="font-mono text-xs font-bold">{stat.delta}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-mono text-[11px] font-bold uppercase tracking-wide">
            <h2>Revenue by day</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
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
                <span className="font-mono text-[10px] font-bold sm:text-[11px]">{day.day}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card className="min-w-0 gap-0 overflow-hidden py-0">
          <CardHeader className="border-b-2 border-border bg-sand-deep py-3">
            <CardTitle className="font-mono text-[11px] font-bold uppercase tracking-wide">
              <h2>Top items</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <Table className="border-0">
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
                  <TableRow key={item.name}>
                    <TableCell className="py-2 pl-4 font-medium">{item.name}</TableCell>
                    <TableCell className="py-2 text-right font-mono text-xs font-bold">{item.units}</TableCell>
                    <TableCell className="py-2 pr-4 text-right font-mono text-xs font-bold">{item.revenue}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="min-w-0 gap-0 overflow-hidden py-0">
          <CardHeader className="border-b-2 border-border bg-sand-deep py-3">
            <CardTitle className="font-mono text-[11px] font-bold uppercase tracking-wide">
              <h2>Reorder soon</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2.5 pb-5">
              {overview.reorderSoon.map((item) => (
                <li key={item.name} className="flex items-center justify-between gap-2 text-sm font-medium">
                  <span>{item.name}</span>
                  <Badge variant={item.daysLeft <= 2 ? "default" : "neutral"} className="px-2 py-0 font-mono font-bold">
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
