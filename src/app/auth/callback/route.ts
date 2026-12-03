import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  fetchGoogleUserInfo,
  GOOGLE_OAUTH_COOKIE,
  googleOAuthCookieOptions,
  resolveGoogleOwner,
} from "@/lib/auth/google";
import { googleOwnerStore } from "@/lib/auth/google-owner-store";
import {
  clearAuthCookieOptions,
  getRequestOrigin,
  isSecureRequest,
  isSupabaseAuthCookieName,
  sanitizeNextPath,
} from "@/lib/auth/security";
import { authCookieDomain, hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = getRequestOrigin(request);
  const googleStarted = request.cookies.has(GOOGLE_OAUTH_COOKIE);
  const secure = isSecureRequest(request);

  function redirect(path: string) {
    const response = NextResponse.redirect(new URL(path, origin), {
      headers: { "Cache-Control": "no-store" },
    });
    if (googleStarted) {
      response.cookies.set(GOOGLE_OAUTH_COOKIE, "", googleOAuthCookieOptions(secure, 0));
    }
    return response;
  }

  const failure = googleStarted ? "/login?error=oauth_failed" : "/login?error=auth";
  // Only exchange PKCE codes bound to the requesting browser's HttpOnly code-verifier cookie.
  const code = searchParams.get("code");
  if (!hasSupabaseEnv() || !code) return redirect(failure);

  const supabase = await createClient({ secure });
  const exchanged = await supabase.auth.exchangeCodeForSession(code).catch(() => null);
  if (!exchanged || exchanged.error || !exchanged.data.session) return redirect(failure);
  const { data } = exchanged;

  const token = data.session.provider_token;
  if (!token && !googleStarted) {
    return redirect(sanitizeNextPath(searchParams.get("next")));
  }

  let path = "/login?error=oauth_failed";
  if (token && data.user) {
    try {
      const google = await fetchGoogleUserInfo(token);
      const result = await resolveGoogleOwner(data.user, google, googleOwnerStore, searchParams.get("next"));
      if (result.keepSession) return redirect(result.path);
      path = result.path;
    } catch {
      // Fall through and discard the session if verification or provisioning fails.
    }
  }

  const cookieStore = await cookies();
  const authCookies = cookieStore.getAll().filter(({ name }) => isSupabaseAuthCookieName(name));
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // The local cookies must be cleared even if Supabase is unavailable.
  } finally {
    for (const { name } of authCookies) {
      cookieStore.set(name, "", clearAuthCookieOptions({ domain: authCookieDomain(), secure }));
    }
  }
  return redirect(path);
}
