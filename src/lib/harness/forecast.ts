import type { PilotSales } from "@/lib/data/harness-pilot";
import type { HarnessAnswer } from "./contract";
import type { NycWeather } from "./weather";

const historyDays = 30;
const dayMs = 24 * 60 * 60 * 1000;
const nycTimeZone = "America/New_York";
const nycDate = new Intl.DateTimeFormat("en-US", { timeZone: nycTimeZone, dateStyle: "short" });
const nycMonth = new Intl.DateTimeFormat("en-US", { timeZone: nycTimeZone, month: "long", year: "numeric" });
const nycMonthNumber = new Intl.DateTimeFormat("en-US", { timeZone: nycTimeZone, month: "numeric" });
const nycYear = new Intl.DateTimeFormat("en-US", { timeZone: nycTimeZone, year: "numeric" });
const seasons = ["winter", "spring", "summer", "fall"];

export function historyStart(end: Date) {
  return new Date(end.getTime() - dayMs * historyDays);
}

export function analyzeSales(
  { menu, lines }: PilotSales,
  start: Date,
  end: Date,
  weather: NycWeather,
): HarnessAnswer["analysis"] | null {
  if (menu.length === 0) return null;

  const totals = new Map(menu.map(({ id, name }) => [id, {
    menuItemId: id, item: name, unitsSold: 0, completedOrders: 0,
  }]));
  const orderIds = new Set<string>();
  const sellingDays = new Set<string>();
  for (const { item_id, order_id, qty, orders } of lines) {
    const entry = totals.get(item_id);
    if (!entry) continue;
    entry.unitsSold += qty;
    entry.completedOrders++;
    orderIds.add(order_id);
    sellingDays.add(nycDate.format(new Date(orders.placed_at)));
  }

  const enoughHistory = orderIds.size >= 5 && sellingDays.size >= 3;
  if (!enoughHistory && weather.length === 0) return null;

  const month = nycMonth.format(end);
  const monthNumber = Number(nycMonthNumber.format(end));
  const season = seasons[Math.floor((monthNumber % 12) / 3)];
  const daysInMonth = new Date(Date.UTC(Number(nycYear.format(end)), monthNumber, 0)).getUTCDate();
  const ranked = [...totals.values()].sort((a, b) => b.unitsSold - a.unitsSold || a.item.localeCompare(b.item));
  const dataUsed: HarnessAnswer["analysis"]["dataUsed"] = [
    { source: "Available shop menu", rows: menu.map(({ id, name }) => ({ menuItemId: id, item: name })) },
    { source: "Shop's completed orders · last 30 days", rows: ranked.map((item) => ({
      ...item, startInclusive: start.toISOString(), endExclusive: end.toISOString(),
    })) },
    { source: "NYC calendar season", rows: [{ month, season }] },
  ];
  if (weather.length) dataUsed.push({ source: "National Weather Service · NYC short-term outlook", rows: weather });

  if (!enoughHistory) {
    return {
      chart: null,
      dataUsed,
      basis: "Based on the available menu, the NYC season and short-term NWS weather, with any recent completed orders as context. Too little shop history to estimate units.",
      confidence: "low",
    };
  }

  const projected = ranked.filter(({ unitsSold }) => unitsSold > 0)
    .map((item) => ({ ...item, forecastUnits: Math.round(item.unitsSold * daysInMonth / historyDays) }));
  dataUsed.push({ source: `${month} · forecast calculation`, rows: projected.map((item) => ({
    ...item, historyDays, daysInMonth,
  })) });

  return {
    chart: {
      kind: "bar",
      title: `${month} best-seller forecast`,
      xLabel: "Menu item",
      yLabel: "Estimated units",
      points: projected.map(({ item, forecastUnits }) => ({ label: item, value: forecastUnits })),
    },
    dataUsed,
    basis: "Projected for the calendar month from units in the shop's completed orders over the last 30 days, for currently available items. " +
      (weather.length ? "NYC season and short-term NWS weather are context, not quantity adjustments."
        : "NYC season is context; NWS weather is unavailable."),
    confidence: "medium",
  };
}
