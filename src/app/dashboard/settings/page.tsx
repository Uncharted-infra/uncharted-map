import { ShopAdminCenter } from "@/components/dashboard/admin-center";
import { requireShop } from "@/lib/auth/shop";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const shop = await requireShop();
  let effectiveShop = shop;

  if (hasSupabaseEnv() && !shop.address) {
    const supabase = await createClient();
    const { data: row } = await supabase
      .from("shops")
      .select("pickup_location")
      .eq("id", shop.id)
      .maybeSingle();
    if (row?.pickup_location) {
      effectiveShop = { ...shop, address: row.pickup_location };
    }
  }

  return <ShopAdminCenter key={effectiveShop.id} shop={effectiveShop} />;
}
