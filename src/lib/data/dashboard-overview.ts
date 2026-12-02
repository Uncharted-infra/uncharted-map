import { z } from "zod";

const overviewSchema = z.object({
  stats: z.array(z.object({ label: z.string(), value: z.string(), delta: z.string() })),
  revenue: z.array(z.object({ day: z.string(), relativeRevenue: z.number().min(0).max(100) })),
  topItems: z.array(z.object({ name: z.string(), units: z.number().int().nonnegative(), revenue: z.string() })),
  reorderSoon: z.array(z.object({ name: z.string(), daysLeft: z.number().int().nonnegative() })),
});

// Fixed design-preview data from Figma frame 6:2, not live shop analytics.
const overviewFixture = overviewSchema.parse({
  stats: [
    { label: "Revenue this week", value: "$2,846", delta: "+12%" },
    { label: "Orders", value: "214", delta: "+8%" },
    { label: "Avg ticket", value: "$13.30", delta: "+3%" },
    { label: "Best seller", value: "Brown butter chocolate chip", delta: "" },
  ],
  revenue: [
    { day: "Mon", relativeRevenue: 34 },
    { day: "Tue", relativeRevenue: 48 },
    { day: "Wed", relativeRevenue: 41 },
    { day: "Thu", relativeRevenue: 62 },
    { day: "Fri", relativeRevenue: 58 },
    { day: "Sat", relativeRevenue: 74 },
    { day: "Sun", relativeRevenue: 90 },
  ],
  topItems: [
    { name: "Brown butter chocolate chip", units: 96, revenue: "$432" },
    { name: "Pistachio croissant", units: 74, revenue: "$370" },
    { name: "Ube crinkle", units: 58, revenue: "$232" },
    { name: "Miso caramel tart", units: 41, revenue: "$205" },
    { name: "Key lime bar", units: 36, revenue: "$144" },
  ],
  reorderSoon: [
    { name: "Pistachio paste", daysLeft: 2 },
    { name: "Cake boxes (6 in.)", daysLeft: 3 },
    { name: "Vanilla bean", daysLeft: 4 },
  ],
});

export function getOverviewFixture() {
  return overviewFixture;
}
