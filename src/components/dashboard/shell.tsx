"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { BarChart3, BookOpen, ClipboardList, FlaskConical, LayoutDashboard, ListChecks, Package, ReceiptText, Settings, UserRound, Wallet } from "lucide-react";
import { Alert, Button, Drawer, NavigationItem, Select, Skeleton } from "@/components/shared-kit/controls";
import { AgentPanel, AgentThreadProvider } from "@/components/dashboard/agent-panel";
import { RolePreviewContext, useStoredPickupPreview, useStoredRolePreview } from "@/components/dashboard/role-preview";
import { canPreviewRoute, DASHBOARD_LINKS, ROLE_HOME, ROLE_LABELS, type DashboardRole } from "@/lib/data/dashboard-roles";
import type { Shop } from "@/lib/data";

const ICONS: Record<string, typeof LayoutDashboard> = {
  "/dashboard": ListChecks,
  "/dashboard/overview": LayoutDashboard,
  "/dashboard/operations": LayoutDashboard,
  "/dashboard/orders": ReceiptText,
  "/dashboard/pickup": ClipboardList,
  "/dashboard/menu": BookOpen,
  "/dashboard/inventory": Package,
  "/dashboard/operations/reports": BarChart3,
  "/dashboard/insights": FlaskConical,
  "/dashboard/finance": Wallet,
  "/dashboard/settings": Settings,
  "/dashboard/account": UserRound,
};

export function DashboardShell({ shop, isSignedIn, children }: { shop: Shop; isSignedIn: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { role, access, hydrated, update } = useStoredRolePreview(shop.id);
  const active = access === "active";
  const allowed = active && canPreviewRoute(role, pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pickupOrders, setPickupOrders } = useStoredPickupPreview(shop.id);
  const sidebarRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const recoveryRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!hydrated) return;
    (access === "active" ? mainRef.current : recoveryRef.current)?.focus();
  }, [access, hydrated, role, pathname]);
  const subscribeToMobileLayout = useCallback((onChange: () => void) => {
    if (!hydrated) return () => {};
    // Browser font changes can update CSS layout without a media-query change event.
    const observer = new ResizeObserver(onChange);
    if (sidebarRef.current) observer.observe(sidebarRef.current);
    return () => observer.disconnect();
  }, [hydrated]);
  const getMobileLayout = useCallback(() => (
    sidebarRef.current !== null && window.getComputedStyle(sidebarRef.current).display === "none"
  ), []);
  const mobileLayout = useSyncExternalStore(subscribeToMobileLayout, getMobileLayout, () => false);
  const title = !allowed ? "Access notice" : DASHBOARD_LINKS.find((link) => link.href === pathname)?.label ?? "Workspace";

  function changeRole(next: DashboardRole) {
    setMenuOpen(false);
    update(next);
    router.replace(ROLE_HOME[next]);
  }

  function navigate(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    const href = link?.getAttribute("href");
    if (!link || !href || !event.currentTarget.contains(link)) return;
    event.preventDefault();
    setMenuOpen(false);
    router.push(href);
  }

  const navigation = active ? DASHBOARD_LINKS.map(link => ({ ...link, icon: ICONS[link.href] ?? LayoutDashboard }))
    .filter(link => (link.roles as DashboardRole[]).includes(role)).map((link) => (
    <NavigationItem
      key={link.href}
      href={link.href}
      current={pathname === link.href}
      icon={<link.icon strokeWidth={2.25} aria-hidden="true" />}
    >
      {link.label}
    </NavigationItem>
  )) : null;

  const signOut = isSignedIn ? (
    <form action="/auth/signout" method="post" className="mt-4 border-t-2 border-border pt-4">
      <Button type="submit" variant="neutral" className="w-full">Sign out</Button>
    </form>
  ) : <div className="mt-4 border-t-2 border-border pt-4"><a className="uc-nav-item" href="/login">Log in</a><p className="mt-2 text-xs text-muted-foreground">Demo only · no signed-in account</p></div>;

  if (!hydrated) return <div role="status" aria-busy="true" className="space-y-4 p-6"><p>Loading workspace preview…</p><Skeleton className="h-32" /></div>;

  return (
    <div className="mb-1 mr-1 flex min-h-[calc(100dvh-4px)] flex-col rounded-base border-2 border-border bg-sand-deep shadow-shadow lg:flex-row [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2">
      <a href="#dashboard-content" className="sr-only z-10 rounded-base border-2 border-border bg-secondary-background p-3 font-bold focus:not-sr-only focus:absolute focus:left-3 focus:top-3">
        Skip to content
      </a>
      <aside ref={sidebarRef} className="hidden w-56 shrink-0 border-r-2 border-border p-3 lg:block">
        <div className="mb-6 flex items-start gap-2 px-1 pt-1">
          <span className="mt-1 inline-block size-5 shrink-0 border-2 border-border bg-main" aria-hidden="true" />
          <div className="min-w-0">
            <p className="break-words font-display text-base font-extrabold">{shop.name}</p>
            <p className="mt-1 font-mono text-xs font-bold">Demo · {ROLE_LABELS[role]} view</p>
          </div>
        </div>
        <nav aria-label="Dashboard" onClick={navigate} className="grid gap-2">{navigation}</nav>
        {signOut}
      </aside>

      <div className="flex min-h-16 items-center gap-3 border-b-2 border-border px-4 py-2 min-[390px]:px-5 lg:hidden">
        <div className="shrink-0 [&>button]:min-h-11">
          {mobileLayout && <Drawer side="left" triggerLabel="Menu" title="Dashboard menu" description={`${shop.name} · Demo · ${ROLE_LABELS[role]} view`} open={menuOpen} onOpenChange={setMenuOpen}>
            <nav aria-label="Dashboard" onClick={navigate} className="grid gap-2">{navigation}</nav>
            {signOut}
          </Drawer>}
        </div>
        <div className="min-w-0">
          <p className="break-words font-display text-base font-extrabold">{shop.name}</p>
          <p className="font-mono text-xs font-bold">Demo · {ROLE_LABELS[role]} view</p>
        </div>
      </div>

      <AgentThreadProvider key={`${shop.id}:${role}:${access}`} shopId={shop.id} pickupOrders={pickupOrders}>
      <div className="m-3 flex min-w-0 flex-1 flex-col rounded-base border-2 border-border bg-secondary-background shadow-shadow lg:ml-0">
        <header className="flex min-h-18 flex-wrap items-center justify-between gap-3 border-b-2 border-border px-4 py-4 min-[390px]:px-5 lg:px-8">
          <h1 className="font-display text-[28px] leading-9 font-extrabold md:text-[32px] md:leading-10">{title}</h1>
          <Select label="Preview role" value={role} onChange={event => changeRole(event.target.value as DashboardRole)} options={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))} />
        </header>
        <main ref={mainRef} id="dashboard-content" tabIndex={-1} aria-label={`${title} content`} className={`min-w-0 flex-1 px-4 pt-6 outline-none min-[390px]:px-5 lg:px-8 lg:pt-8 ${pathname === "/dashboard" ? "pb-8" : "pb-20 xl:pb-8"}`}>
          <p className="mb-6 text-xs text-muted-foreground">Sample-data workspace · Preview role changes the demo only, not account permissions.</p>
          <RolePreviewContext.Provider key={`${shop.id}:${role}:${access}`} value={{ role, pickupOrders, setPickupOrders, setAccess: next => { setMenuOpen(false); update(role, next); } }}>
            {!active ? <Alert title={access === "expired" ? "Session expired · preview" : "Shop access removed · preview"} tone="attention" urgent><p>{access === "expired" ? "Sign in again to continue. The workspace content has been cleared." : "This account no longer has access to this shop. Contact the owner to request access."}</p><div className="mt-4 flex flex-wrap gap-3"><Button ref={recoveryRef} variant="neutral" onClick={() => { update(role); router.replace(ROLE_HOME[role]); }}>Restart role demo</Button><a className="uc-nav-item" href="/login" onClick={() => update(role)}>Go to login</a></div></Alert>
              : !allowed ? <Alert title="This section isn’t in your role" tone="attention"><p>{ROLE_LABELS[role]} view doesn’t include this section. No section content is shown in this preview.</p><div className="mt-4"><NavigationItem href={ROLE_HOME[role]}>{role === "staff" ? "Back to pickup queue" : "Back to operations"} →</NavigationItem></div></Alert>
                : <div key={`${role}:${pathname}`}>{children}</div>}
          </RolePreviewContext.Provider>
        </main>
      </div>
      {allowed && role === "owner" && pathname !== "/dashboard" && <AgentPanel />}
      </AgentThreadProvider>
    </div>
  );
}
