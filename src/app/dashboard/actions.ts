"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireShop } from "@/lib/auth/shop";
import { data } from "@/lib/data";
import type { Order } from "@/lib/data";
import { pilotOrderStatusSchema } from "@/lib/pilot/contract";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function advanceOrderAction(orderId: string, status: Order["status"]) {
  const shop = await requireShop();
  if (hasSupabaseEnv()) {
    const parsedStatus = pilotOrderStatusSchema.safeParse(status);
    if (!parsedStatus.success) {
      throw new Error("Unsupported order status transition.");
    }
    const supabase = await createClient();
    const { error } = await supabase
      .from("orders")
      .update({ status: parsedStatus.data })
      .eq("id", orderId)
      .eq("shop_id", shop.id);
    if (error) throw error;
  } else {
    await data.updateOrderStatus(orderId, status);
  }
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard");
}

export async function toggleAvailabilityAction(itemId: string, available: boolean) {
  const shop = await requireShop();
  if (hasSupabaseEnv()) {
    const supabase = await createClient();
    const { error } = await supabase
      .from("menu_items")
      .update({ available })
      .eq("id", itemId)
      .eq("shop_id", shop.id);
    if (error) throw error;
  } else {
    await data.setMenuItemAvailability(itemId, available);
  }
  revalidatePath("/dashboard/menu");
}

export async function updateShopAction(formData: FormData) {
  const shop = await requireShop();
  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const state = String(formData.get("state") ?? "").trim();

  if (hasSupabaseEnv()) {
    const supabase = await createClient();
    const updates: { name?: string; pickup_location?: string } = {};
    if (name) updates.name = name;
    const pickupLocation = [address, city, state].filter(Boolean).join(", ");
    if (pickupLocation) updates.pickup_location = pickupLocation;
    if (Object.keys(updates).length > 0) {
      const { error } = await supabase.from("shops").update(updates).eq("id", shop.id);
      if (error) throw error;
    }
  } else {
    await data.updateShop(shop.id, {
      name,
      story: String(formData.get("story") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      address,
      city,
      state,
    });
  }
  revalidatePath("/dashboard/settings");
  redirect("/dashboard/settings?saved=1");
}
