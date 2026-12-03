import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/supabase/database.types";

const shopIdSchema = z.string().uuid();
const menuItemSchema = z.object({ id: shopIdSchema, name: z.string().min(1) });
const orderLineSchema = z.object({
  item_id: shopIdSchema,
  order_id: shopIdSchema,
  qty: z.number().int().positive(),
  orders: z.object({ placed_at: z.string().datetime({ offset: true }) }),
});

export type PilotSales = {
  menu: z.infer<typeof menuItemSchema>[];
  lines: z.infer<typeof orderLineSchema>[];
};

type PilotReader = Pick<SupabaseClient<Database>, "from">;

export async function hasPilotShopMembership(
  client: PilotReader,
  profileId: string,
  shopId: string,
) {
  if (!shopIdSchema.safeParse(shopId).success) return false;

  const { data, error } = await client.from("shop_members").select("shop_id")
    .eq("profile_id", profileId).eq("shop_id", shopId).maybeSingle();
  if (error) throw new Error("Could not check pilot shop membership.");
  return data !== null;
}

const pageSize = 500;

async function readPages<T>(
  schema: z.ZodType<T>,
  read: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
) {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await read(from, from + pageSize - 1);
    if (error) throw new Error("Could not read pilot sales data.");
    const page = schema.array().parse(data);
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export async function readPilotSales(
  client: PilotReader,
  shopId: string,
  start: Date,
  end: Date,
): Promise<PilotSales> {
  const [menu, lines] = await Promise.all([
    readPages(menuItemSchema, (from, to) => client.from("menu_items").select("id,name")
      .eq("shop_id", shopId).eq("available", true).order("id").range(from, to)),
    readPages(orderLineSchema, (from, to) => client.from("order_items")
      .select("item_id,order_id,qty,orders!inner(placed_at)")
      .eq("shop_id", shopId).eq("orders.shop_id", shopId).eq("orders.status", "completed")
      .gte("orders.placed_at", start.toISOString()).lt("orders.placed_at", end.toISOString())
      .order("id").range(from, to)),
  ]);
  return { menu, lines };
}
