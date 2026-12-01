import { Card, CardContent, CardHeader, Progress, StatusBadge } from "@/components/shared-kit/controls";
import { flavorLabFixture } from "@/lib/data/flavor-lab-fixture";

export default function FlavorLabPage() {
  const { trends, pairings } = flavorLabFixture;
  const maxUnits = Math.max(...trends.map((flavor) => flavor.unitsLastWeek));

  return (
    <div className="grid items-stretch gap-6 xl:grid-cols-[2fr_1fr]">
      <Card role="region" aria-labelledby="network-trends-heading">
        <CardHeader>
          <h2
            id="network-trends-heading"
            className="font-display text-2xl leading-8 font-extrabold"
          >
            Trending across the network
          </h2>
        </CardHeader>
        <CardContent>
          <p className="mb-6 text-xs text-muted-foreground">Fixed demo snapshot · Units indexed to the top flavor · Changes vs previous 7 days</p>
          <ul className="flex flex-col gap-4">
            {trends.map((flavor) => (
              <li key={flavor.tag} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                <div className="min-w-0">
                  <Progress label={`${flavor.tag} · ${flavor.unitsLastWeek} units`} value={Math.round((flavor.unitsLastWeek / maxUnits) * 100)} />
                </div>
                <StatusBadge tone={flavor.wowPct >= 0 ? "info" : "attention"}>
                  {flavor.wowPct > 0 ? "+" : ""}
                  {flavor.wowPct}%
                </StatusBadge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card role="region" aria-labelledby="try-next-heading">
        <CardHeader>
          <h2
            id="try-next-heading"
            className="font-display text-2xl leading-8 font-extrabold"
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
