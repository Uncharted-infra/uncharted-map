import { MenuList } from "@/components/dashboard/menu-list";
import { requireShop } from "@/lib/auth/shop";
import { data } from "@/lib/data";
import type { MenuItem } from "@/lib/data";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export default async function MenuPage() {
  const shop = await requireShop();
  let items: MenuItem[];

  if (hasSupabaseEnv()) {
    const supabase = await createClient();
    const { data: rows, error } = await supabase
      .from("menu_items")
      .select("id, shop_id, name, description, price_cents, available")
      .eq("shop_id", shop.id)
      .order("name");
    if (error) throw error;
    items = (rows ?? []).map((row) => ({
      id: row.id,
      shopId: row.shop_id,
      name: row.name,
      description: row.description,
      priceCents: row.price_cents,
      category: "pastry",
      flavorTags: [],
      photo: null,
      available: row.available,
      bestseller: false,
    }));
  } else {
    items = await data.getMenu(shop.id);
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Menu</h1>
        <p className="mt-1 text-sm font-medium text-muted-foreground">
          Toggle availability — sold-out items disappear from the shop page instantly.
        </p>
      </div>
      <MenuList items={items} />
    </div>
  );
}
