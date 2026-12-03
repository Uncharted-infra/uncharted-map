import { z } from "zod";

const nwsOrigin = "https://api.weather.gov";
const nycPoint = `${nwsOrigin}/points/40.7128,-74.0060`;
const pointSchema = z.object({ properties: z.object({ forecast: z.string().url() }) });
const dailySchema = z.object({
  properties: z.object({
    periods: z.array(z.object({
      name: z.string().min(1),
      startTime: z.string().datetime({ offset: true }),
      isDaytime: z.boolean(),
      temperature: z.number().finite(),
      temperatureUnit: z.enum(["F", "C"]),
      shortForecast: z.string().min(1),
    })),
  }),
});

export async function readNycWeather(fetcher: typeof fetch) {
  async function read(url: string) {
    const response = await fetcher(url, {
      headers: { Accept: "application/geo+json", "User-Agent": "Uncharted Harness (https://uncharted.sh)" },
      redirect: "error",
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 3600 },
    });
    if (!response.ok) throw new Error("NWS request failed.");
    return response.json();
  }

  try {
    const point = pointSchema.parse(await read(nycPoint));
    const forecastUrl = new URL(point.properties.forecast);
    if (forecastUrl.origin !== nwsOrigin ||
      !/^\/gridpoints\/[A-Z]+\/\d+,\d+\/forecast$/.test(forecastUrl.pathname) ||
      forecastUrl.search || forecastUrl.hash || forecastUrl.username || forecastUrl.password) return [];

    const { properties } = dailySchema.parse(await read(forecastUrl.href));
    return properties.periods.filter((period) => period.isDaytime).slice(0, 3)
      .map(({ name, startTime, temperature, temperatureUnit, shortForecast }) => ({
        period: name, startsAt: startTime, temperature, temperatureUnit, forecast: shortForecast,
      }));
  } catch {
    return [];
  }
}

export type NycWeather = Awaited<ReturnType<typeof readNycWeather>>;
