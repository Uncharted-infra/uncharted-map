import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authVerifyRateLimiter, extractClientIp } from "@/lib/auth/rate-limit";
import {
  authEmailSchema,
  isSameOriginRequest,
  isSecureRequest,
  sanitizeNextPath,
} from "@/lib/auth/security";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const verifyOtpSchema = z.object({
  email: authEmailSchema,
  token: z.string().trim().regex(/^\d{6,8}$/, "Enter the verification code from your email."),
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

  const parsed = verifyOtpSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "INVALID_INPUT", message: "Enter your email and verification code." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const safeNext = sanitizeNextPath(parsed.data.next, "/dashboard");
  const ip = extractClientIp(request.headers);

  const limit = authVerifyRateLimiter.checkAndConsume({ email, ip });
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        retryAfterSeconds: limit.retryAfterSeconds,
        message: `Too many verification attempts. Try again in ${limit.retryAfterSeconds}s.`,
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

  const supabase = await createClient({ secure: isSecureRequest(request) });
  const { error } = await supabase.auth.verifyOtp({
    email,
    token: parsed.data.token,
    type: "email",
  });

  if (error) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_CODE",
        message: "That code is invalid or expired. Request a new one.",
      },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { ok: true, redirectTo: safeNext },
    { headers: { "Cache-Control": "no-store" } },
  );
}
