import { NextResponse, type NextRequest } from "next/server";
import {
  clearAuthCookieOptions,
  isSecureRequest,
  isSupabaseAuthCookieName,
} from "@/lib/auth/security";
import { authCookieDomain, hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const secure = isSecureRequest(request);
  const domain = authCookieDomain();

  if (hasSupabaseEnv()) {
    const supabase = await createClient({ secure });
    await supabase.auth.signOut({ scope: "global" });
  }

  const { origin } = new URL(request.url);
  const response = NextResponse.redirect(new URL("/login", origin), {
    status: 303,
    headers: { "Cache-Control": "no-store" },
  });

  for (const cookie of request.cookies.getAll()) {
    if (!isSupabaseAuthCookieName(cookie.name)) continue;
    response.cookies.set(cookie.name, "", clearAuthCookieOptions({ domain, secure }));
    if (domain) {
      response.cookies.set(cookie.name, "", clearAuthCookieOptions({ secure }));
    }
  }

  return response;
}
