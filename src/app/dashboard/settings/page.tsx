import { ShopAdminCenter } from "@/components/dashboard/admin-center";
import { requireShop } from "@/lib/auth/shop";

export default async function SettingsPage() {
  const shop = await requireShop();
  return <ShopAdminCenter key={shop.id} shop={shop} />;
}
