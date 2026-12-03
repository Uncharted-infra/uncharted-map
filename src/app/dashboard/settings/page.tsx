import { updateShopAction } from "@/app/dashboard/actions";
import { ShopAdminCenter } from "@/components/dashboard/admin-center";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireShop } from "@/lib/auth/shop";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const [{ saved, error }, shop] = await Promise.all([searchParams, requireShop()]);

  if (!hasSupabaseEnv()) {
    return <ShopAdminCenter key={shop.id} shop={shop} />;
  }

  let defaultAddress = shop.address;
  if (!defaultAddress) {
    const supabase = await createClient();
    const { data: row, error: locationError } = await supabase
      .from("shops")
      .select("pickup_location")
      .eq("id", shop.id)
      .maybeSingle();
    if (locationError) throw locationError;
    if (row?.pickup_location) {
      defaultAddress = row.pickup_location;
    }
  }

  const errorMessage =
    error === "name_required"
      ? "Enter a shop name before saving."
      : error === "pickup_location_required"
        ? "Pickup location is required while a pickup window is scheduled."
        : null;

  return (
    <div className="max-w-xl">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Settings</h1>
      <p className="mt-1 text-sm font-medium text-muted-foreground">Your shop, as customers see it.</p>

      <Card className="mt-6 p-5">
        <form action={updateShopAction} className="space-y-4">
          <div>
            <Label htmlFor="name" className="font-mono text-[11px] font-bold uppercase text-muted-foreground">
              Shop name
            </Label>
            <Input id="name" name="name" required defaultValue={shop.name} className="mt-1" />
          </div>
          <div>
            <Label htmlFor="address" className="font-mono text-[11px] font-bold uppercase text-muted-foreground">
              Pickup location
            </Label>
            <Input id="address" name="address" defaultValue={defaultAddress} className="mt-1" />
          </div>
          {errorMessage && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {errorMessage}
            </p>
          )}
          <div className="flex items-center gap-3">
            <Button type="submit">Save changes</Button>
            {saved === "1" && (
              <span className="rounded-base border-2 border-border bg-blue px-1.5 font-mono text-[11px] font-bold uppercase">
                Saved
              </span>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
