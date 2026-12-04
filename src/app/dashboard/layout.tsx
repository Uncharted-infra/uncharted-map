import { redirect } from "next/navigation";
import { UnprovisionedShopHelp } from "@/components/auth/unprovisioned-shop-help";
import { DashboardShell } from "@/components/dashboard/shell";
import { getOwnerAccess, requireShop } from "@/lib/auth/shop";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const access = await getOwnerAccess();

  if (access.status === "unauthenticated") {
    redirect("/login");
  }

  if (access.status === "mfa_required") {
    redirect("/verify?next=%2Fdashboard");
  }

  if (access.status === "unprovisioned") {
    return <UnprovisionedShopHelp email={access.user.email} />;
  }

  const shop = await requireShop();
  return (
    <DashboardShell shop={shop} isSignedIn={access.status === "authorized"}>
      {children}
    </DashboardShell>
  );
}
