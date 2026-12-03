import { NextResponse, type NextRequest } from "next/server";
import { getRequestOrigin, isSecureRequest, sanitizeNextPath } from "@/lib/auth/security";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = getRequestOrigin(request);
  const next = sanitizeNextPath(searchParams.get("next"), "/dashboard");

  if (!hasSupabaseEnv()) {
    return NextResponse.redirect(new URL("/login?error=auth", origin), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  // Only exchange PKCE codes bound to the requesting browser's HttpOnly code-verifier cookie.
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient({ secure: isSecureRequest(request) });
    const { error } = await supabase.auth.exchangeCodeForSession(code);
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
