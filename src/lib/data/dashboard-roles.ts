import { z } from "zod";

export const dashboardRoleSchema = z.enum(["owner", "manager", "staff"]);
export type DashboardRole = z.infer<typeof dashboardRoleSchema>;
export type PreviewAccess = "active" | "expired" | "revoked";

export const ROLE_LABELS: Record<DashboardRole, string> = {
  owner: "Owner", manager: "Manager", staff: "Staff",
};

export const ROLE_HOME: Record<DashboardRole, string> = {
  owner: "/dashboard", manager: "/dashboard/operations", staff: "/dashboard/pickup",
};

export const DASHBOARD_LINKS = [
  { href: "/dashboard", label: "Shop log", roles: ["owner"] },
  { href: "/dashboard/overview", label: "Overview", roles: ["owner"] },
  { href: "/dashboard/operations", label: "Operations", roles: ["manager"] },
  { href: "/dashboard/orders", label: "Orders", roles: ["owner", "manager"] },
  { href: "/dashboard/pickup", label: "Pickup queue", roles: ["staff"] },
  { href: "/dashboard/menu", label: "Menu items", roles: ["owner", "manager"] },
  { href: "/dashboard/inventory", label: "Inventory", roles: ["owner", "manager"] },
  { href: "/dashboard/operations/reports", label: "Operations report", roles: ["owner", "manager"] },
  { href: "/dashboard/insights", label: "Flavor Lab", roles: ["owner"] },
  { href: "/dashboard/finance", label: "Financial reports", roles: ["owner"] },
  { href: "/dashboard/settings", label: "Shop settings", roles: ["owner"] },
  { href: "/dashboard/account", label: "My account", roles: ["owner", "manager", "staff"] },
] satisfies { href: string; label: string; roles: DashboardRole[] }[];

// This models frontend demo visibility only. Server authorization is separate work.
export function canPreviewRoute(role: DashboardRole, pathname: string): boolean {
  if (role === "owner") return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  return DASHBOARD_LINKS.some(link =>
    (link.roles as DashboardRole[]).includes(role) &&
    (pathname === link.href ||
      ["/dashboard/orders", "/dashboard/pickup"].includes(link.href) && pathname.startsWith(`${link.href}/`)),
  );
}

export function parseRolePreview(value: string | null): { role: DashboardRole; access: PreviewAccess } {
  const [role, access] = (value ?? "").split(":");
  return {
    role: dashboardRoleSchema.safeParse(role).success ? role as DashboardRole : "owner",
    access: access === "expired" || access === "revoked" ? access : "active",
  };
}
