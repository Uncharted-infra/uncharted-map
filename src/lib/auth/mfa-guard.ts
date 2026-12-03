import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type OwnerMfaCode = "VERIFIED" | "MFA_REQUIRED" | "SHOP_NOT_PROVISIONED";

export type OwnerMfaAccess =
  | { code: "UNAUTHENTICATED" }
  | { code: OwnerMfaCode; user: Pick<User, "id" | "email"> };

export async function requireOwnerMfa(
  client: SupabaseClient<Database>,
  authenticatedUser?: Pick<User, "id" | "email">,
): Promise<OwnerMfaAccess> {
  const result = authenticatedUser ? { data: { user: authenticatedUser }, error: null } : await client.auth.getUser();
  const user = result.data.user;
  if (result.error || !user) return { code: "UNAUTHENTICATED" };

  const { data: code, error } = await client.rpc("owner_mfa_access");
  if (error || (code !== "VERIFIED" && code !== "MFA_REQUIRED" && code !== "SHOP_NOT_PROVISIONED")) {
    throw new Error("Could not check owner verification.");
  }
  return { code, user };
}
