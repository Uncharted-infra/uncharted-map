import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { GOOGLE_OAUTH_COOKIE, googleOAuthCookieOptions } from "@/lib/auth/google";
import { authOtpRateLimiter, extractClientIp } from "@/lib/auth/rate-limit";
import {
  authEmailSchema,
  getAuthCallbackUrl,
  isSameOriginRequest,
  isSecureRequest,
} from "@/lib/auth/security";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const requestOtpSchema = z.object({
  email: authEmailSchema,
  next: z.string().max(512).optional(),
});

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request, { requireJsonContentType: true })) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", message: "Cross-site auth requests are not allowed." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_INPUT", message: "Invalid JSON payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = requestOtpSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "INVALID_INPUT", message: "Enter a valid email address." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const ip = extractClientIp(request.headers);

  const limit = authOtpRateLimiter.checkAndConsume({ email, ip });
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        retryAfterSeconds: limit.retryAfterSeconds,
        message: `Too many sign-in requests. Try again in ${limit.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(limit.retryAfterSeconds),
        },
      },
    );
  }

  if (!hasSupabaseEnv()) {
    return NextResponse.json(
      {
        ok: false,
        code: "AUTH_UNAVAILABLE",
        message: "Authentication is not configured in this environment.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const emailRedirectTo = getAuthCallbackUrl(request, parsed.data.next);
  const secure = isSecureRequest(request);
  const supabase = await createClient({ secure });

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo,
    },
  });

  if (error) {
    if (error.status === 429) {
      return NextResponse.json(
        {
          ok: false,
          code: "RATE_LIMITED",
          retryAfterSeconds: 60,
          message: "Too many sign-in requests. Try again shortly.",
        },
        {
          status: 429,
          headers: { "Cache-Control": "no-store", "Retry-After": "60" },
        },
      );
    }

    return NextResponse.json(
      {
        ok: false,
        code: "AUTH_ERROR",
        message: "Could not send a sign-in link right now. Please try again.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(GOOGLE_OAUTH_COOKIE, "", googleOAuthCookieOptions(secure, 0));
  return response;
}
