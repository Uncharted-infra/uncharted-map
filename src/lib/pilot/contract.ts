import { z } from "zod";

export const pilotOwnerPath = "/pilot";
export const pilotSlugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
export const pilotStorefrontPath = (slug: string) => `/order/${pilotSlugSchema.parse(slug)}`;

const idSchema = z.string().uuid();
const timestampSchema = z.string().datetime({ offset: true });
const centsSchema = z.number().int().min(0).max(2_147_483_647);
const nonblankSchema = z.string().trim().min(1);

const pickupDetails = z.object({
  location: nonblankSchema,
  timezone: z.string().refine((timezone) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: timezone });
      return true;
    } catch {
      return false;
    }
  }, "Invalid time zone"),
  startsAt: timestampSchema,
  endsAt: timestampSchema,
});

const endsAfterStart = ({ startsAt, endsAt }: z.infer<typeof pickupDetails>) =>
  Date.parse(startsAt) < Date.parse(endsAt);
const invalidEnd = {
  path: ["endsAt"],
  message: "Pickup must end after it starts",
};

export const pickupDetailsSchema = pickupDetails.refine(endsAfterStart, invalidEnd);
export const pickupWindowSchema = pickupDetails.extend({
  cutoffAt: timestampSchema,
}).refine(endsAfterStart, invalidEnd).refine(({ cutoffAt, startsAt }) => Date.parse(cutoffAt) <= Date.parse(startsAt), {
  path: ["cutoffAt"],
  message: "Cutoff must be at or before pickup starts",
});
export type PickupWindow = z.infer<typeof pickupWindowSchema>;

export const pilotShopSchema = z.object({
  id: idSchema,
  slug: pilotSlugSchema,
  name: nonblankSchema,
  pickupWindow: pickupWindowSchema.nullable(),
  responseMinutes: z.number().int().positive(),
  published: z.boolean(),
  paused: z.boolean(),
});
export type PilotShop = z.infer<typeof pilotShopSchema>;

const publicItemSchema = z.object({
  id: idSchema,
  name: nonblankSchema,
  description: z.string(),
  priceCents: centsSchema,
});

export const pilotMenuItemSchema = publicItemSchema.extend({
  shopId: idSchema,
  available: z.boolean(),
});
export type PilotMenuItem = z.infer<typeof pilotMenuItemSchema>;

const paymentSchema = {
  paymentMethod: z.literal("pay_at_pickup"),
  currency: z.literal("USD"),
};

export const pilotStorefrontSchema = pilotShopSchema.pick({ slug: true, name: true, responseMinutes: true }).extend({
  pickupWindow: pickupWindowSchema,
  acceptingOrders: z.boolean(),
  items: z.array(publicItemSchema),
  ...paymentSchema,
});
export type PilotStorefront = z.infer<typeof pilotStorefrontSchema>;

export const pilotOrderStatusSchema = z.enum(["placed", "accepted", "ready", "completed", "cancelled"]);
export type PilotOrderStatus = z.infer<typeof pilotOrderStatusSchema>;
export const pilotOrderTransitions = {
  placed: ["accepted", "cancelled"],
  accepted: ["ready", "cancelled"],
  ready: ["completed"],
  completed: [],
  cancelled: [],
} as const satisfies Record<PilotOrderStatus, readonly PilotOrderStatus[]>;

export const pilotOrderTransitionSchema = z.object({
  orderId: idSchema,
  expectedStatus: pilotOrderStatusSchema,
  nextStatus: pilotOrderStatusSchema,
}).refine(({ expectedStatus, nextStatus }) => {
  const allowed: readonly PilotOrderStatus[] = pilotOrderTransitions[expectedStatus];
  return allowed.includes(nextStatus);
}, { path: ["nextStatus"], message: "Invalid pickup order transition" });
export type PilotOrderTransition = z.infer<typeof pilotOrderTransitionSchema>;

const quantitySchema = z.number().int().min(1).max(99);
const orderContactSchema = z.object({
  customerName: nonblankSchema,
  customerPhone: nonblankSchema,
  contactConsent: z.literal(true),
});

export const pilotOrderSchema = orderContactSchema.extend({
  id: idSchema,
  shopId: idSchema,
  reference: nonblankSchema,
  status: pilotOrderStatusSchema,
  totalCents: centsSchema,
  ...paymentSchema,
  pickup: pickupDetailsSchema,
  placedAt: timestampSchema,
  acceptedAt: timestampSchema.nullable(),
  readyAt: timestampSchema.nullable(),
  completedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  lines: z.array(z.object({
    itemId: idSchema,
    name: nonblankSchema,
    qty: quantitySchema,
    unitPriceCents: centsSchema,
  })).min(1),
});
export type PilotOrder = z.infer<typeof pilotOrderSchema>;

export const pilotCartSchema = z.object({
  shopSlug: pilotSlugSchema,
  lines: z.array(z.object({
    itemId: idSchema,
    qty: quantitySchema,
    expectedUnitPriceCents: centsSchema,
  }).strict()).min(1).refine(
    (lines) => new Set(lines.map(({ itemId }) => itemId)).size === lines.length,
    "Each item may appear only once",
  ),
});
export type PilotCart = z.infer<typeof pilotCartSchema>;

export const pilotCheckoutSchema = pilotCartSchema.merge(orderContactSchema).extend({
  submissionKey: idSchema,
}).strict();
export type PilotCheckout = z.infer<typeof pilotCheckoutSchema>;

export type PilotCheckoutResult =
  | { ok: true; reference: string; responseMinutes: number; paymentMethod: "pay_at_pickup" }
  | { ok: false; code: "invalid_input" | "not_open" | "cart_changed" | "rate_limited" | "unavailable" };
