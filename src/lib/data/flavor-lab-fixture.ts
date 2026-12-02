import { z } from "zod";

const flavorLabSchema = z.object({
  trends: z.array(
    z.object({
      tag: z.string(),
      unitsLastWeek: z.number().int().nonnegative(),
      wowPct: z.number().int(),
    }),
  ),
  pairings: z.array(
    z.object({
      name: z.string(),
      note: z.string(),
    }),
  ),
});

// Design-only fixture from Dashboard / Flavor Lab (Figma frame 9:2).
export const flavorLabFixture = flavorLabSchema.parse({
  trends: [
    { tag: "pistachio", unitsLastWeek: 214, wowPct: 37 },
    { tag: "ube", unitsLastWeek: 128, wowPct: 32 },
    { tag: "miso caramel", unitsLastWeek: 96, wowPct: 19 },
    { tag: "brown butter", unitsLastWeek: 342, wowPct: 10 },
    { tag: "key lime", unitsLastWeek: 88, wowPct: 5 },
    { tag: "peach", unitsLastWeek: 176, wowPct: -4 },
  ],
  pairings: [
    {
      name: "Pistachio × brown butter",
      note: "Both climbing — pairs with your best seller",
    },
    {
      name: "Ube × key lime",
      note: "Bright flavor weekends are trending",
    },
    {
      name: "Miso caramel × pretzel",
      note: "Salty-sweet up 19% w/w",
    },
  ],
});
