import { z } from "zod";
import { sanitizeNextPath } from "./security";

export const GOOGLE_OAUTH_COOKIE = "google-oauth-pending";

export function googleOAuthCookieOptions(secure: boolean, maxAge: number) {
  return { httpOnly: true, secure, sameSite: "lax", path: "/auth/callback", maxAge } as const;
}

const googleUserInfo = z.object({
  sub: z.string().min(1),
  email: z.string().min(1),
  email_verified: z.boolean().optional(),
});

export type GoogleUserInfo = z.infer<typeof googleUserInfo>;

export async function fetchGoogleUserInfo(providerToken: string): Promise<GoogleUserInfo> {
  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${providerToken}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Could not verify Google identity.");
  return googleUserInfo.parse(await response.json());
}

export interface GoogleOwnerUser {
  id: string;
  email?: string;
  identities?: { provider: string; identity_data?: Record<string, unknown> }[];
}

export interface ApprovedLead {
  id: string;
  email: string;
  shop_id: string;
}

export interface GoogleOwnerStore {
  getApprovedLeadByEmail(email: string): Promise<ApprovedLead | null>;
  provisionApprovedOwner(userId: string, lead: ApprovedLead): Promise<boolean>;
}

export function googleCallbackUrl(origin: string, next: string | null): string {
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", sanitizeNextPath(next));
  return callback.toString();
}

export async function resolveGoogleOwner(
  user: GoogleOwnerUser,
  google: GoogleUserInfo,
  store: GoogleOwnerStore,
  next: string | null,
): Promise<{ path: string; keepSession: boolean }> {
  if (google.email_verified !== true) {
    return { path: "/login?error=email_unverified", keepSession: false };
  }

  const email = google.email.toLowerCase();
  if (
    user.email?.toLowerCase() !== email ||
    !user.identities?.some(({ provider, identity_data }) =>
      provider === "google" && identity_data?.sub === google.sub)
  ) {
    return { path: "/login?error=oauth_failed", keepSession: false };
  }

  const lead = await store.getApprovedLeadByEmail(email);
  if (!lead || lead.email !== email || !(await store.provisionApprovedOwner(user.id, lead))) {
    return { path: "/pending", keepSession: false };
  }

  const search = new URLSearchParams({ next: sanitizeNextPath(next) });
  return { path: `/verify?${search}`, keepSession: true };
}
