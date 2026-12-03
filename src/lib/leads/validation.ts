import { z } from "zod";
import type { LeadSignup } from ".";

export const leadEmail = z.string().trim().max(254).email().toLowerCase();

export const leadSignupSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: leadEmail,
  shopName: z.string().trim().min(1).max(150),
  segment: z.enum(["ice_cream_shop", "instagram_seller", "bakery", "other"]),
  website: z.string().trim().max(300).refine((value) => {
    if (!value) return true;
    const url = URL.parse(value);
    return url !== null && (url.protocol === "http:" || url.protocol === "https:");
  }).optional(),
  instagramHandle: z.string().trim().regex(/^(?:@?[a-z\d._]{1,30})?$/i).optional(),
  city: z.string().trim().max(100).optional(),
  turnstileToken: z.string().max(2048),
  contactUrl: z.string().optional(),
}) satisfies z.ZodType<LeadSignup & { contactUrl?: string }>;
