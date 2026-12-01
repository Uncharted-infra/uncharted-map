"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FlaskConical, LayoutDashboard, Package, ReceiptText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Shop } from "@/lib/data";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/orders", label: "Orders", icon: ReceiptText },
  { href: "/dashboard/inventory", label: "Inventory", icon: Package },
  { href: "/dashboard/insights", label: "Flavor Lab", icon: FlaskConical },
];

export function DashboardShell({ shop, children }: { shop: Shop; children: React.ReactNode }) {
  const pathname = usePathname();
  const title = LINKS.find((link) => link.href === pathname)?.label
    ?? (pathname.startsWith("/dashboard/menu") ? "Menu" : "Settings");

  return (
    <div className="mb-1 mr-1 flex min-h-[calc(100dvh-4px)] flex-col rounded-base border-2 border-border bg-sand-deep shadow-shadow md:flex-row">
      <a href="#dashboard-content" className="sr-only z-10 rounded-base border-2 border-border bg-secondary-background p-3 font-bold focus:not-sr-only focus:absolute focus:left-3 focus:top-3">
        Skip to content
      </a>
      <aside className="shrink-0 border-b-2 border-border p-3 md:w-56 md:border-b-0 md:border-r-2">
        <div className="mb-4 flex items-center gap-2 px-1 pt-1">
          <span className="inline-block size-5 shrink-0 border-2 border-border bg-main" aria-hidden="true" />
          <span className="min-w-0 break-words font-display text-base font-extrabold">{shop.name}</span>
        </div>
        <nav aria-label="Dashboard" className="grid grid-cols-2 gap-2 md:grid-cols-1">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-base border-2 border-transparent px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground",
                pathname === link.href
                  ? "border-border bg-main text-main-foreground shadow-shadow"
                  : "hover:border-border hover:bg-secondary-background",
              )}
            >
              <link.icon className="size-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
              {link.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="m-3 flex min-w-0 flex-1 flex-col rounded-base border-2 border-border bg-secondary-background shadow-shadow md:ml-0">
        <header className="flex min-h-[54px] flex-wrap items-center justify-between gap-3 border-b-2 border-border px-5 py-3">
          <div className="flex min-w-0 items-baseline gap-3">
            <h1 className="font-display text-xl font-extrabold">{title}</h1>
            <span className="hidden font-mono text-[11px] font-bold text-muted-foreground lg:inline">map.uncharted.sh/dashboard</span>
          </div>
          <Badge variant="neutral" className="bg-background px-2 py-0 font-mono font-bold">Last 7 days</Badge>
        </header>
        <main id="dashboard-content" tabIndex={-1} className="min-w-0 flex-1 px-4 py-5 outline-none sm:px-5">{children}</main>
      </div>
    </div>
  );
}
