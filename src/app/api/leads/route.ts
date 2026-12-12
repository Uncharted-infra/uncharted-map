import { isIP } from "node:net";
import { after } from "next/server";
import { serverEnv } from "@/lib/env/server";
import type { LeadSignupError, LeadSignupResponse } from "@/lib/leads";
import { createLeadStore } from "@/lib/leads/server";
import { emailNewLead, verifyTurnstile } from "@/lib/leads/services";
import { leadSignupSchema } from "@/lib/leads/validation";

const allowedOrigins = new Set(["https://uncharted.sh", "https://www.uncharted.sh"]);
const sitePreviewOrigin = /^https:\/\/uncharted-site-(?:[a-z0-9]{9}|git-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)-ayushs06s-projects\.vercel\.app$/;
const rateLimitWindowMs = 15 * 60 * 1000;
const rateLimitOriginMs = Date.UTC(2000, 0, 1);
const errorStatus: Record<LeadSignupError, number> = {
  invalid: 400,
  rate_limited: 429,
  spam_suspected: 403,
  unavailable: 503,
};

function corsHeaders(request: Request) {
  const headers = new Headers({ Vary: "Origin", "Cache-Control": "no-store" });
  const origin = request.headers.get("origin");
  if (origin && (
    allowedOrigins.has(origin) ||
    (process.env.VERCEL_ENV === "preview" && sitePreviewOrigin.test(origin)) ||
    (process.env.NODE_ENV === "development" && process.env.VERCEL_ENV === undefined && origin === "http://localhost:3000")
  )) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Expose-Headers", "Retry-After");
  }
  return headers;
}

function reply(headers: Headers, body: LeadSignupResponse, status = body.ok ? 200 : errorStatus[body.code]) {
  return Response.json(body, { status, headers });
}

function retryAfterSeconds(now: number) {
  const elapsed = now - rateLimitOriginMs;
  const windowEnd = (Math.floor(elapsed / rateLimitWindowMs) + 1) * rateLimitWindowMs;
  return Math.max(1, Math.ceil((windowEnd - elapsed) / 1000));
}

export function OPTIONS(request: Request) {
  const headers = corsHeaders(request);
  if (!headers.has("Access-Control-Allow-Origin")) return reply(headers, { ok: false, code: "invalid" }, 403);
  headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  return new Response(null, { status: 204, headers });
}

export async function POST(request: Request) {
  const headers = corsHeaders(request);
  if (!headers.has("Access-Control-Allow-Origin")) return reply(headers, { ok: false, code: "invalid" }, 403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reply(headers, { ok: false, code: "invalid" });
  }

  try {
    const store = createLeadStore();
    const forwardedIp = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.trim() : undefined;
    const ip = forwardedIp && isIP(forwardedIp) ? forwardedIp : "0.0.0.0";
    if (!(await store.consumeRateLimit(ip))) {
      headers.set("Retry-After", String(retryAfterSeconds(Date.now())));
      return reply(headers, { ok: false, code: "rate_limited" });
    }

    const payload: unknown = await request.json().catch(() => null);
    const parsed = leadSignupSchema.safeParse(payload);
    if (!parsed.success) return reply(headers, { ok: false, code: "invalid" });
    if (parsed.data.contactUrl?.trim()) return reply(headers, { ok: true });

    const { TURNSTILE_SECRET_KEY, RESEND_API_KEY } = serverEnv();
    if (TURNSTILE_SECRET_KEY && !(await verifyTurnstile(parsed.data.turnstileToken, TURNSTILE_SECRET_KEY))) {
      return reply(headers, { ok: false, code: "spam_suspected" });
    }

    const inserted = await store.insertSignup(parsed.data);
    if (RESEND_API_KEY) {
      const lead = parsed.data;
      after(async () => {
        if (!inserted) return;
        try {
          await emailNewLead(lead, RESEND_API_KEY);
        } catch {
          console.error("Lead was stored, but the signup notification failed.");
        }
      });
    }
    return reply(headers, { ok: true });
  } catch {
    return reply(headers, { ok: false, code: "unavailable" });
  }
}
