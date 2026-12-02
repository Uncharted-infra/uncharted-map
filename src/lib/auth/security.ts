import type { CookieOptions } from "@supabase/ssr";

const DUMMY_ORIGIN = "https://uncharted.local";
const DISALLOWED_REDIRECT_PREFIXES = ["/auth/callback", "/auth/signout", "/api/auth"];
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

/**
 * Allows only same-origin relative paths (rejecting external URLs, protocol-relative
 * `//host`, backslash tricks `/\host`, control chars, and auth callback loops).
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!raw) return fallback;
  const candidate = raw.trim();
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  if (candidate.includes("\\") || CONTROL_CHARS_RE.test(candidate)) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(candidate, DUMMY_ORIGIN);
  } catch {
    return fallback;
  }

  if (parsed.origin !== DUMMY_ORIGIN) return fallback;
  if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) return fallback;
  if (
    DISALLOWED_REDIRECT_PREFIXES.some(
      (prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`),
    )
  ) {
    return fallback;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export interface AuthCookiePolicy {
  domain?: string;
  secure: boolean;
}

export function isSecureRequest(request: { url: string; headers?: Pick<Headers, "get"> }): boolean {
  const forwardedProto = request.headers?.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwardedProto === "https") return true;
  if (forwardedProto === "http") return false;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

export function defaultSecureCookieFlag(domain?: string): boolean {
  return process.env.NODE_ENV === "production" || Boolean(domain);
}

/**
 * Enforces HttpOnly, Secure (in HTTPS/production/cross-subdomain), SameSite=Lax (or stricter),
 * Path=/, and optional AUTH_COOKIE_DOMAIN on all Supabase auth cookies.
 */
export function buildAuthCookieOptions(
  options: CookieOptions | undefined,
  policy: AuthCookiePolicy,
): CookieOptions {
  const sameSite = options?.sameSite === "strict" ? "strict" : "lax";
  const next: CookieOptions = {
    ...options,
    path: options?.path || "/",
    httpOnly: true,
    sameSite,
    secure: policy.secure || Boolean(policy.domain),
  };

  if (policy.domain) {
    next.domain = policy.domain;
  } else {
    delete next.domain;
  }

  return next;
}

export function clearAuthCookieOptions(policy: AuthCookiePolicy): CookieOptions {
  return buildAuthCookieOptions(
    {
      maxAge: 0,
      expires: new Date(0),
      path: "/",
    },
    policy,
  );
}

export function isSupabaseAuthCookieName(name: string): boolean {
  return name.startsWith("sb-") && (name.includes("auth-token") || name.includes("code-verifier"));
}
