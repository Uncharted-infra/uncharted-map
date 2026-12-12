import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { requireOwnerMfa } from "@/lib/auth/mfa-guard";
import { ownerSignInDestination } from "@/lib/auth/owner-sign-in";
import { buildAuthCookieOptions, isSecureRequest, sanitizeNextPath } from "@/lib/auth/security";
import type { Database } from "@/lib/supabase/database.types";
import { authCookieDomain, hasSupabaseEnv, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

const PUBLIC_PATHS = ["/", "/login", "/pending", "/signup"];

export function isPublicLeadSubmission(pathname: string, method: string): boolean {
  return pathname === "/api/leads" && (method === "POST" || method === "OPTIONS");
}

function isPublic(pathname: string): boolean {
  return (
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/api/auth/") ||
    pathname === "/design-system" ||
    pathname.startsWith("/design-system/")
  );
}

export async function proxy(request: NextRequest) {
  if (isPublicLeadSubmission(request.nextUrl.pathname, request.method)) {
    return NextResponse.next({ request });
  }

  // Mock mode: no Supabase configured — no auth gate.
  if (!hasSupabaseEnv()) return NextResponse.next({ request });

  const domain = authCookieDomain();
  const secure = isSecureRequest(request);
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseUrl()!, supabaseKey()!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, buildAuthCookieOptions(options, { domain, secure })),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const isVerifyPage = pathname === "/verify";

  if (!user && !isPublic(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { ok: false, code: "UNAUTHENTICATED", message: "Sign in required." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const safeNext = isVerifyPage
      ? ownerSignInDestination(request.nextUrl.searchParams.get("next"))
      : sanitizeNextPath(`${pathname}${search}`, "/dashboard");
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", safeNext);
    return NextResponse.redirect(url);
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    const safeNext = ownerSignInDestination(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(safeNext, request.nextUrl.origin));
  }

  if (user && (isVerifyPage || pathname === "/dashboard" || pathname.startsWith("/dashboard/"))) {
    const access = await requireOwnerMfa(supabase, user);
    const headers = { "Cache-Control": "no-store" };
    if (isVerifyPage && access.code !== "MFA_REQUIRED") {
      const destination = access.code === "SHOP_NOT_PROVISIONED"
        ? "/pending"
        : ownerSignInDestination(request.nextUrl.searchParams.get("next"));
      const response = NextResponse.redirect(new URL(destination, request.nextUrl.origin), { headers });
      for (const cookie of supabaseResponse.cookies.getAll()) response.cookies.set(cookie);
      return response;
    }
    if (!isVerifyPage && access.code === "MFA_REQUIRED") {
      let response: NextResponse;
      if (request.method === "GET" || request.method === "HEAD") {
        const verify = new URL("/verify", request.nextUrl.origin);
        verify.searchParams.set("next", sanitizeNextPath(`${pathname}${search}`));
        response = NextResponse.redirect(verify, { headers });
      } else {
        response = NextResponse.json(
          { ok: false, code: "MFA_REQUIRED", message: "Two-factor verification required." },
          { status: 403, headers },
        );
      }
      for (const cookie of supabaseResponse.cookies.getAll()) response.cookies.set(cookie);
      return response;
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
