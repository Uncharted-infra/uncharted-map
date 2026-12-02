import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { isSecureRequest, sanitizeNextPath } from "@/lib/auth/security";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>(["email", "magiclink", "signup"]);

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const next = sanitizeNextPath(searchParams.get("next"), "/dashboard");

  if (!hasSupabaseEnv()) {
    return NextResponse.redirect(new URL("/login?error=auth", origin), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const supabase = await createClient({ secure: isSecureRequest(request) });

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin), {
        headers: { "Cache-Control": "no-store" },
      });
    }
  } else if (tokenHash && rawType && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: rawType as EmailOtpType,
    });
    if (!error) {
      return NextResponse.redirect(new URL(next, origin), {
        headers: { "Cache-Control": "no-store" },
      });
    }
  }

  return NextResponse.redirect(new URL("/login?error=auth", origin), {
    headers: { "Cache-Control": "no-store" },
  });
}
