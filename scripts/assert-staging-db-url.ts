import { isProductionSupabaseUrl } from "../src/lib/env/supabase-target";

const url = process.env.STAGING_DB_URL ?? "";
let decodedUrl: string;
try {
  decodedUrl = decodeURIComponent(url);
  const protocol = new URL(url).protocol;
  if (protocol !== "postgres:" && protocol !== "postgresql:") throw new Error();
} catch {
  throw new Error("STAGING_DB_URL must be a valid PostgreSQL URL.");
}

if (isProductionSupabaseUrl(decodedUrl)) {
  throw new Error("Refusing to apply staging migrations to production Supabase.");
}
