import { FinancialReports } from "@/components/dashboard/financial-reports";
import { requireShop } from "@/lib/auth/shop";
import { data } from "@/lib/data";
import { getFinanceDemo } from "@/lib/data/finance-demo";

export default async function FinancePage() {
  const shop = await requireShop();
  const menu = await data.getMenu(shop.id);
  return <FinancialReports key={shop.id} fixture={getFinanceDemo(shop.id, menu)} />;
}
