import { NextResponse, type NextRequest } from "next/server";
import {
  formatClearedCookieHeader,
  getRequestOrigin,
  isSameOriginRequest,
  isSecureRequest,
  isSupabaseAuthCookieName,
} from "@/lib/auth/security";
import { authCookieDomain, hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", message: "Cross-site sign-out requests are not allowed." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const secure = isSecureRequest(request);
  const domain = authCookieDomain();

  if (hasSupabaseEnv()) {
    const supabase = await createClient({ secure });
    await supabase.auth.signOut({ scope: "global" });
  }

  const origin = getRequestOrigin(request);
  const response = NextResponse.redirect(new URL("/login", origin), {
    status: 303,
    headers: { "Cache-Control": "no-store" },
  });

  for (const cookie of request.cookies.getAll()) {
    if (!isSupabaseAuthCookieName(cookie.name)) continue;
    response.headers.append("Set-Cookie", formatClearedCookieHeader(cookie.name, { domain, secure }));
    if (domain) {
      response.headers.append("Set-Cookie", formatClearedCookieHeader(cookie.name, { secure }));
    }
  }

  return response;
}
