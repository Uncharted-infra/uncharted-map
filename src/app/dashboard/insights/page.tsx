import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { flavorLabFixture } from "@/lib/data/flavor-lab-fixture";
import { cn } from "@/lib/utils";

export default function FlavorLabPage() {
  const { trends, pairings } = flavorLabFixture;
  const maxUnits = Math.max(...trends.map((flavor) => flavor.unitsLastWeek));

  return (
    <div className="grid items-stretch gap-6 xl:grid-cols-[2fr_1fr]">
      <Card role="region" aria-labelledby="network-trends-heading">
        <CardHeader>
          <h2
            id="network-trends-heading"
            className="font-mono text-xs font-bold uppercase"
          >
            Trending across the network
          </h2>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-4">
            {trends.map((flavor) => (
              <li key={flavor.tag} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:flex">
                <span className="min-w-0 text-sm font-medium sm:w-28 sm:shrink-0">
                  {flavor.tag}
                </span>
                <div
                  role="meter"
                  aria-label={`${flavor.tag} sales last week`}
                  aria-valuemin={0}
                  aria-valuemax={maxUnits}
                  aria-valuenow={flavor.unitsLastWeek}
                  aria-valuetext={`${flavor.unitsLastWeek} units sold last week`}
                  className="col-span-2 row-start-2 h-3 min-w-0 flex-1 overflow-hidden rounded-base border-2 border-border bg-sand-deep"
                >
                  <div
                    className="h-full bg-main"
                    style={{ width: `${Math.round((flavor.unitsLastWeek / maxUnits) * 100)}%` }}
                  />
                </div>
                <Badge
                  aria-label={`${flavor.wowPct > 0 ? "Up" : "Down"} ${Math.abs(flavor.wowPct)}% week over week`}
                  className={cn(
                    "col-start-2 row-start-1 w-12 px-1 py-0 text-center font-mono text-xs font-bold tabular-nums text-foreground",
                    flavor.wowPct >= 0 ? "bg-blue" : "bg-main",
                  )}
                >
                  {flavor.wowPct > 0 ? "+" : ""}
                  {flavor.wowPct}%
                </Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card role="region" aria-labelledby="try-next-heading">
        <CardHeader>
          <h2
            id="try-next-heading"
            className="font-mono text-xs font-bold uppercase text-muted-foreground"
          >
            Try next
          </h2>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-4">
            {pairings.map((pairing) => (
              <li key={pairing.name}>
                <p className="text-sm font-medium">{pairing.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{pairing.note}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
