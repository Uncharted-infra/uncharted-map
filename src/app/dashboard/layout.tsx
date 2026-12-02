import { DashboardShell } from "@/components/dashboard/shell";
import { getCurrentUser, requireShop } from "@/lib/auth/shop";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [shop, user] = await Promise.all([requireShop(), getCurrentUser()]);
  return <DashboardShell shop={shop} isSignedIn={Boolean(user)}>{children}</DashboardShell>;
}
