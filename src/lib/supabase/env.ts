import { publicEnv } from "../env/public";

export function supabaseUrl(): string | undefined {
  return publicEnv.NEXT_PUBLIC_SUPABASE_URL;
}

export function supabaseKey(): string | undefined {
  return (
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function hasSupabaseEnv(): boolean {
  return Boolean(supabaseUrl() && supabaseKey());
}

export function authCookieDomain(): string | undefined {
  return process.env.AUTH_COOKIE_DOMAIN || undefined;
}

export function mapOrigin(): string {
  return publicEnv.NEXT_PUBLIC_MAP_ORIGIN ??
    (process.env.NODE_ENV === "production" ? "https://map.uncharted.sh" : "http://localhost:3001");
}

export function siteOrigin(): string {
  return publicEnv.NEXT_PUBLIC_SITE_ORIGIN ??
    (process.env.NODE_ENV === "production" ? "https://uncharted.sh" : "http://localhost:3000");
}
