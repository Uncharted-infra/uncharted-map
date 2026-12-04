export type LeadSignup = { name: string; email: string; shopName: string; segment: "ice_cream_shop" | "instagram_seller" | "bakery" | "other";
  website?: string; instagramHandle?: string; city?: string; turnstileToken: string }
// POST /api/leads (public, CORS uncharted.sh, Origin check) body LeadSignup -> { ok: true } // same response whether new or duplicate
// errors: invalid | rate_limited | spam_suspected | unavailable   -> { ok:false, code }

export type LeadSignupError = "invalid" | "rate_limited" | "spam_suspected" | "unavailable";
export type LeadSignupResponse = { ok: true } | { ok: false; code: LeadSignupError };
