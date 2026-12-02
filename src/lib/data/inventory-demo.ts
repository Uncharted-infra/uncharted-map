import { z } from "zod";

const inventoryDemoSchema = z.object({
  recommendation: z.object({
    title: z.string(),
    detail: z.string(),
  }),
  items: z.array(
    z.object({
      id: z.string(),
      ingredient: z.string(),
      onHand: z.number().nonnegative(),
      perWeek: z.number().nonnegative(),
      unit: z.string(),
      daysLeft: z.number().int().nonnegative(),
      reorder: z.boolean(),
    }),
  ),
});

// Design-only fixture from Figma's Dashboard / Inventory frame (8:2).
const inventoryDemo = inventoryDemoSchema.parse({
  recommendation: {
    title: "Order 12 lb pistachio paste before Thursday",
    detail: "Usage up 37% w/w",
  },
  items: [
    { id: "pistachio-paste", ingredient: "Pistachio paste", onHand: 4, perWeek: 12, unit: "lb", daysLeft: 2, reorder: true },
    { id: "cake-boxes", ingredient: "Cake boxes (6 in.)", onHand: 18, perWeek: 42, unit: "", daysLeft: 3, reorder: true },
    { id: "vanilla-bean", ingredient: "Vanilla bean", onHand: 9, perWeek: 16, unit: "oz", daysLeft: 4, reorder: false },
    { id: "unsalted-butter", ingredient: "Unsalted butter", onHand: 36, perWeek: 58, unit: "lb", daysLeft: 4, reorder: false },
    { id: "ube-halaya", ingredient: "Ube halaya", onHand: 5, perWeek: 6, unit: "jars", daysLeft: 6, reorder: false },
    { id: "bread-flour", ingredient: "Bread flour", onHand: 48, perWeek: 50, unit: "lb", daysLeft: 7, reorder: false },
    { id: "brown-sugar", ingredient: "Brown sugar", onHand: 22, perWeek: 20, unit: "lb", daysLeft: 8, reorder: false },
    { id: "eggs", ingredient: "Eggs", onHand: 15, perWeek: 12, unit: "doz", daysLeft: 9, reorder: false },
  ],
});

export function getInventoryDemo() {
  return inventoryDemo;
}
