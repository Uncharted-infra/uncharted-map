import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { buildAuthCookieOptions, defaultSecureCookieFlag } from "@/lib/auth/security";
import type { Database } from "./database.types";
import { authCookieDomain, supabaseKey, supabaseUrl } from "./env";

export async function createClient(options?: { secure?: boolean }) {
  const cookieStore = await cookies();
  const domain = authCookieDomain();
  const secure = options?.secure ?? defaultSecureCookieFlag(domain);

  return createServerClient<Database>(supabaseUrl()!, supabaseKey()!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options: cookieOptions }) =>
            cookieStore.set(name, value, buildAuthCookieOptions(cookieOptions, { domain, secure })),
          );
        } catch {
          // Called from a Server Component — the proxy refreshes sessions.
        }
      },
    },
  });
}
