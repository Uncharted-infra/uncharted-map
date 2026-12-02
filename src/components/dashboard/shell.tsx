"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { BookOpen, FlaskConical, LayoutDashboard, Package, ReceiptText, Settings, Wallet } from "lucide-react";
import { Badge, Button, Drawer, NavigationItem } from "@/components/shared-kit/controls";
import { AgentPanel } from "@/components/dashboard/agent-panel";
import type { Shop } from "@/lib/data";

const LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/orders", label: "Orders", icon: ReceiptText },
  { href: "/dashboard/inventory", label: "Inventory", icon: Package },
  { href: "/dashboard/insights", label: "Flavor Lab", icon: FlaskConical },
];

const TOOL_LINKS = [
  { href: "/dashboard/menu", label: "Menu items", icon: BookOpen },
  { href: "/dashboard/finance", label: "Financial reports", icon: Wallet },
  { href: "/dashboard/settings", label: "Shop settings", icon: Settings },
];

export function DashboardShell({ shop, isSignedIn, children }: { shop: Shop; isSignedIn: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const subscribeToMobileLayout = useCallback((onChange: () => void) => {
    // Browser font changes can update CSS layout without a media-query change event.
    const observer = new ResizeObserver(onChange);
    if (sidebarRef.current) observer.observe(sidebarRef.current);
    return () => observer.disconnect();
  }, []);
  const getMobileLayout = useCallback(() => (
    sidebarRef.current !== null && window.getComputedStyle(sidebarRef.current).display === "none"
  ), []);
  const mobileLayout = useSyncExternalStore(subscribeToMobileLayout, getMobileLayout, () => false);
  const title = [...LINKS, ...TOOL_LINKS].find((link) => link.href === pathname)?.label ?? "Dashboard";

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

  const navigation = LINKS.map((link) => (
    <NavigationItem
      key={link.href}
      href={link.href}
      current={pathname === link.href}
      icon={<link.icon strokeWidth={2.25} aria-hidden="true" />}
    >
      {link.label}
    </NavigationItem>
  ));

  const shopTools = (
    <nav aria-label="Shop tools" onClick={navigate} className="mt-6 grid gap-2 border-t-2 border-border pt-4">
      {TOOL_LINKS.map((link) => (
        <NavigationItem key={link.href} href={link.href} current={pathname === link.href} icon={<link.icon strokeWidth={2.25} aria-hidden="true" />}>
          {link.label}
        </NavigationItem>
      ))}
    </nav>
  );

  const signOut = isSignedIn ? (
    <form action="/auth/signout" method="post" className="mt-4 border-t-2 border-border pt-4">
      <Button type="submit" variant="neutral" className="w-full">Sign out</Button>
    </form>
  ) : null;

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
            <p className="mt-1 font-mono text-xs font-bold">Demo · Owner view</p>
          </div>
        </div>
        <nav aria-label="Dashboard" onClick={navigate} className="grid gap-2">{navigation}</nav>
        {shopTools}
        {signOut}
      </aside>

      <div className="flex min-h-16 items-center gap-3 border-b-2 border-border px-4 py-2 min-[390px]:px-5 lg:hidden">
        <div className="shrink-0 [&>button]:min-h-11">
          {mobileLayout && <Drawer side="left" triggerLabel="Menu" title="Dashboard menu" description={`${shop.name} · Demo · Owner view`} open={menuOpen} onOpenChange={setMenuOpen}>
            <nav aria-label="Dashboard" onClick={navigate} className="grid gap-2">{navigation}</nav>
            {shopTools}
            {signOut}
          </Drawer>}
        </div>
        <div className="min-w-0">
          <p className="break-words font-display text-base font-extrabold">{shop.name}</p>
          <p className="font-mono text-xs font-bold">Demo · Owner view</p>
        </div>
      </div>

      <div className="m-3 flex min-w-0 flex-1 flex-col rounded-base border-2 border-border bg-secondary-background shadow-shadow lg:ml-0">
        <header className="flex min-h-18 flex-wrap items-center justify-between gap-3 border-b-2 border-border px-4 py-4 min-[390px]:px-5 lg:px-8">
          <h1 className="font-display text-[28px] leading-9 font-extrabold md:text-[32px] md:leading-10">{title}</h1>
          <Badge variant="neutral" className="bg-background px-2 py-0 font-mono font-bold">{pathname === "/dashboard" ? "Last 7 days" : "Demo workspace"}</Badge>
        </header>
        <main id="dashboard-content" tabIndex={-1} className="min-w-0 flex-1 px-4 pt-6 pb-20 outline-none min-[390px]:px-5 lg:px-8 lg:pt-8 xl:pb-8">{children}</main>
      </div>
      <AgentPanel key={shop.id} shopId={shop.id} />
    </div>
  );
}
