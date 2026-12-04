import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_OAUTH_COOKIE, googleCallbackUrl, googleOAuthCookieOptions } from "@/lib/auth/google";
import { getRequestOrigin, isSecureRequest } from "@/lib/auth/security";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const headers = { "Cache-Control": "no-store" };

  if (hasSupabaseEnv()) {
    const secure = isSecureRequest(request);
    const supabase = await createClient({ secure });
    const result = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: googleCallbackUrl(origin, request.nextUrl.searchParams.get("next")),
        skipBrowserRedirect: true,
      },
    }).catch(() => null);
    if (result?.data.url && !result.error) {
      const response = NextResponse.redirect(result.data.url, { headers });
      response.cookies.set(GOOGLE_OAUTH_COOKIE, "1", googleOAuthCookieOptions(secure, 600));
      return response;
    }
  }

  return NextResponse.redirect(new URL("/login?error=oauth_failed", origin), { headers });
}
