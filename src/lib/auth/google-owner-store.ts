import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { serverEnv } from "@/lib/env/server";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseUrl } from "@/lib/supabase/env";
import type { GoogleOwnerStore } from "./google";

const approvedLead = z.object({ id: z.string().uuid(), email: z.string(), shop_id: z.string().uuid() });

function createServiceClient<Schema = Database>() {
  const url = supabaseUrl();
  const key = serverEnv().SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Owner provisioning is not configured.");

  return createClient<Schema>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export const googleOwnerStore: GoogleOwnerStore = {
  async getApprovedLeadByEmail(email) {
    const { data, error } = await createServiceClient<unknown>().from("leads")
      .select("id, email, shop_id")
      .eq("email", email)
      .eq("status", "approved")
      .not("shop_id", "is", null)
      .maybeSingle();
    if (error) throw new Error("Lead approval could not be read.");
    return approvedLead.nullable().parse(data);
  },
  async provisionApprovedOwner(userId, lead) {
    const { data, error } = await createServiceClient().rpc("provision_google_owner", {
      p_user_id: userId,
      p_email: lead.email,
      p_lead_id: lead.id,
      p_shop_id: lead.shop_id,
    });
    if (error) throw error;
    return data === true;
  },
};
