import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";
import { pilotShopSchema, pilotSlugSchema, pilotStorefrontSchema } from "./contract";

export async function getPilotStorefront(client: SupabaseClient<Database>, slug: string) {
  if (!pilotSlugSchema.safeParse(slug).success) return null;
  const { data, error } = await client.rpc("get_pilot_storefront", { p_slug: slug });
  if (error) throw error;
  return data === null ? null : pilotStorefrontSchema.parse(data);
}

export async function getOwnerPilotShop(client: SupabaseClient<Database>) {
  const { data, error } = await client.from("shops")
    .select("id, slug, name, pickup_location, pickup_timezone, pickup_starts_at, pickup_ends_at, order_cutoff_at, response_minutes, published, paused")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return pilotShopSchema.parse({
    id: data.id,
    slug: data.slug,
    name: data.name,
    responseMinutes: data.response_minutes,
    published: data.published,
    paused: data.paused,
    pickupWindow: data.pickup_starts_at === null ? null : {
      location: data.pickup_location,
      timezone: data.pickup_timezone,
      startsAt: data.pickup_starts_at,
      endsAt: data.pickup_ends_at,
      cutoffAt: data.order_cutoff_at,
    },
  });
}
