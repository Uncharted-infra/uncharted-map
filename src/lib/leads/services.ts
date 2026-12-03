import { z } from "zod";
import type { LeadSignup } from ".";

export async function verifyTurnstile(token: string, secret: string): Promise<boolean> {
  if (!token.trim()) return false;

  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("Turnstile is unavailable.");
  const result = z.object({
    success: z.boolean(),
    "error-codes": z.array(z.string()).optional(),
  }).parse(await response.json());
  if (result["error-codes"]?.some((code) =>
    ["missing-input-secret", "invalid-input-secret", "internal-error"].includes(code),
  )) throw new Error("Turnstile is unavailable.");
  return result.success;
}

export async function emailNewLead(lead: LeadSignup, apiKey: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Uncharted <signups@mail.uncharted.sh>",
      to: ["ayush@uncharted.sh"],
      subject: "New Uncharted signup",
      text: `Name: ${lead.name}\nEmail: ${lead.email}\nShop: ${lead.shopName}\nSegment: ${lead.segment}`,
    }),
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("Lead notification is unavailable.");
}
