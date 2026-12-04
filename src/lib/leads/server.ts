import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { serverEnv } from "../env/server";
import { supabaseUrl } from "../supabase/env";
import type { LeadSignup } from ".";
import { leadEmail } from "./validation";

export function createLeadStore() {
  const { SUPABASE_SERVICE_ROLE_KEY } = serverEnv();
  const url = supabaseUrl();
  if (!url || !SUPABASE_SERVICE_ROLE_KEY) throw new Error("Lead storage is unavailable.");

  const supabase = createClient(url, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  return {
    async consumeRateLimit(ip: string): Promise<boolean> {
      const { data, error } = await supabase.rpc("consume_lead_rate_limit", { client_ip: ip });
      if (error) throw new Error("Lead rate limit is unavailable.");
      return z.boolean().parse(data);
    },
    async insertSignup(lead: LeadSignup): Promise<boolean> {
      const { data, error } = await supabase.from("leads")
        .upsert({
          name: lead.name,
          email: lead.email,
          shop_name: lead.shopName,
          segment: lead.segment,
          website: lead.website || null,
          instagram_handle: lead.instagramHandle || null,
          city: lead.city || null,
          consent_at: new Date().toISOString(),
        }, { onConflict: "email", ignoreDuplicates: true })
        .select("id");
      if (error) throw new Error("Lead submission could not be stored.");
      return z.array(z.object({ id: z.string().uuid() })).parse(data).length > 0;
    },
    supabase,
  };
}

const approvedLeadSchema = z.object({
  id: z.string().uuid(),
  email: leadEmail,
  shop_id: z.string().uuid(),
});

export async function getApprovedLeadByEmail(email: string) {
  const { supabase } = createLeadStore();
  const { data, error } = await supabase.from("leads")
    .select("id, email, shop_id")
    .eq("email", leadEmail.parse(email))
    .eq("status", "approved")
    .maybeSingle();
  if (error) throw new Error("Lead approval could not be read.");
  return approvedLeadSchema.nullable().parse(data);
}

export async function approveLead(email: string, shopId: string) {
  const { supabase } = createLeadStore();
  const { data, error } = await supabase.from("leads")
    .update({ status: "approved", shop_id: z.string().uuid().parse(shopId) })
    .eq("email", leadEmail.parse(email))
    .select("id, email, shop_id")
    .maybeSingle();
  if (error) throw new Error("Lead could not be approved.");
  return approvedLeadSchema.nullable().parse(data);
}
