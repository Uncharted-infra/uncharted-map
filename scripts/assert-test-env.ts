import { isProductionSupabaseUrl } from "../src/lib/env/supabase-target";

if (isProductionSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)) {
  throw new Error("Tests must use mock or staging Supabase, not production.");
}
