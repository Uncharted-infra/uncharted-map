import type { CookieOptions } from "@supabase/ssr";
import { z } from "zod";

const DUMMY_ORIGIN = "https://uncharted.local";
const DISALLOWED_REDIRECT_PREFIXES = ["/auth/callback", "/auth/google", "/auth/signout", "/api/auth"];
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const MAILBOX_ATOM_RE = /^[a-z\d!#$%&'*+/=?^_`{|}~-]+$/i;
const DNS_LABEL_RE = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i;

export const authEmailSchema = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .refine((email) => {
    const parts = email.split("@");
    if (parts.length !== 2 || /\s/.test(email)) return false;
    const [local, domain] = parts;
    const labels = domain.split(".");
    return (
      local.length > 0 &&
      local.length <= 64 &&
      local.split(".").every((atom) => MAILBOX_ATOM_RE.test(atom)) &&
      labels.length >= 2 &&
      labels.every((label) => DNS_LABEL_RE.test(label))
    );
  }, "Enter a valid email address.");

export function getRequestOrigin(request: { url: string; headers: Pick<Headers, "get"> }): string {
  const parsedUrl = new URL(request.url);
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const proto = forwardedProto === "https" || forwardedProto === "http" ? `${forwardedProto}:` : parsedUrl.protocol;
  const rawHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const host = rawHost?.split(",")[0]?.trim();
  if (host) {
    try {
      return new URL(`${proto}//${host}`).origin;
    } catch {
      // Fall back to parsedUrl.origin
    }
  }
  return parsedUrl.origin;
}

export function getAuthCallbackUrl(
  request: { url: string; headers: Pick<Headers, "get"> },
  next?: string,
): string {
  const callback = new URL("/auth/callback", getRequestOrigin(request));
  const safeNext = sanitizeNextPath(next);
  if (safeNext !== "/dashboard") callback.searchParams.set("next", safeNext);
  return callback.toString();
}

/**
 * Rejects cross-site browser requests (login/sign-out CSRF).
 */
export function isSameOriginRequest(
  request: { url: string; headers: Pick<Headers, "get"> },
  options?: { requireJsonContentType?: boolean },
): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  let expectedOrigin: string;
  try {
    expectedOrigin = getRequestOrigin(request);
  } catch {
    return false;
  }

  const originHeader = request.headers.get("origin")?.trim();
  if (originHeader) {
    if (originHeader !== expectedOrigin) return false;
  } else {
    const refererHeader = request.headers.get("referer")?.trim();
    if (refererHeader) {
      try {
        if (new URL(refererHeader).origin !== expectedOrigin) return false;
      } catch {
        return false;
      }
    }
  }

  if (options?.requireJsonContentType) {
    const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.startsWith("application/json")) return false;
  }

  return true;
}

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

/**
 * Serializes an expired Set-Cookie header so sign-out can emit both domain-scoped
 * and host-only expirations for the same cookie name without NextResponse.cookies
 * overwriting the first entry.
 */
export function formatClearedCookieHeader(name: string, policy: AuthCookiePolicy): string {
  const opts = clearAuthCookieOptions(policy);
  const parts = [
    `${name}=`,
    `Path=${opts.path ?? "/"}`,
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "Max-Age=0",
    "HttpOnly",
    `SameSite=${opts.sameSite === "strict" ? "Strict" : "Lax"}`,
  ];
  if (opts.domain) parts.push(`Domain=${opts.domain}`);
  if (opts.secure) parts.push("Secure");
  return parts.join("; ");
}

export function isSupabaseAuthCookieName(name: string): boolean {
  return name.startsWith("sb-") && (name.includes("auth-token") || name.includes("code-verifier"));
}
