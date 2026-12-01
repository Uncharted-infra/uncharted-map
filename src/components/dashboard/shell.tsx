"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FlaskConical, LayoutDashboard, Menu, Package, ReceiptText, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  const dialog = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const title = LINKS.find((link) => link.href === pathname)?.label
    ?? (pathname.startsWith("/dashboard/menu") ? "Menu" : "Settings");

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const navigation = LINKS.map((link) => (
    <Link
      key={link.href}
      href={link.href}
      onClick={() => dialog.current?.close()}
      aria-current={pathname === link.href ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-base border-2 border-transparent px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground motion-reduce:transition-none",
        pathname === link.href
          ? "border-border bg-main text-foreground shadow-shadow"
          : "hover:border-border hover:bg-secondary-background",
      )}
    >
      <link.icon className="size-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
      {link.label}
    </Link>
  ));

  return (
    <div className="mb-1 mr-1 flex min-h-[calc(100dvh-4px)] flex-col rounded-base border-2 border-border bg-sand-deep shadow-shadow lg:flex-row">
      <a href="#dashboard-content" className="sr-only z-10 rounded-base border-2 border-border bg-secondary-background p-3 font-bold focus:not-sr-only focus:absolute focus:left-3 focus:top-3">
        Skip to content
      </a>
      <aside className="hidden w-56 shrink-0 border-r-2 border-border p-3 lg:block">
        <div className="mb-6 flex items-start gap-2 px-1 pt-1">
          <span className="mt-1 inline-block size-5 shrink-0 border-2 border-border bg-main" aria-hidden="true" />
          <div className="min-w-0">
            <p className="break-words font-display text-base font-extrabold">{shop.name}</p>
            <p className="mt-1 font-mono text-xs font-bold">Demo · Owner view</p>
          </div>
        </div>
        <nav aria-label="Dashboard" className="grid gap-2">{navigation}</nav>
      </aside>

      <div className="flex min-h-16 items-center gap-3 border-b-2 border-border px-4 py-2 min-[390px]:px-5 lg:hidden">
        <Button
          variant="neutral"
          size="lg"
          className="shrink-0 px-3 motion-reduce:transition-none motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-controls="dashboard-navigation"
          onClick={() => {
            dialog.current?.showModal();
            setMenuOpen(true);
          }}
        >
          <Menu aria-hidden="true" /> Menu
        </Button>
        <div className="min-w-0">
          <p className="break-words font-display text-base font-extrabold">{shop.name}</p>
          <p className="font-mono text-xs font-bold">Demo · Owner view</p>
        </div>
      </div>

      <dialog
        id="dashboard-navigation"
        ref={dialog}
        onClose={() => setMenuOpen(false)}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const controls = event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]");
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        aria-labelledby="navigation-title"
        className="m-0 h-dvh max-h-none w-[min(320px,calc(100vw-32px))] max-w-none rounded-r-base border-2 border-border bg-sand-deep p-4 text-foreground shadow-shadow backdrop:bg-overlay"
      >
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 id="navigation-title" className="font-display text-xl font-extrabold">Dashboard menu</h2>
          <Button variant="neutral" size="icon-lg" className="motion-reduce:transition-none motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0" aria-label="Close menu" onClick={() => dialog.current?.close()}>
            <X aria-hidden="true" />
          </Button>
        </div>
        <p className="break-words font-display text-base font-extrabold">{shop.name}</p>
        <p className="mb-6 mt-1 font-mono text-xs font-bold">Demo · Owner view</p>
        <nav aria-label="Dashboard" className="grid gap-2">{navigation}</nav>
      </dialog>

      <div className="m-3 flex min-w-0 flex-1 flex-col rounded-base border-2 border-border bg-secondary-background shadow-shadow lg:ml-0">
        <header className="flex min-h-18 flex-wrap items-center justify-between gap-3 border-b-2 border-border px-4 py-4 min-[390px]:px-5 lg:px-8">
          <h1 className="font-display text-[28px] leading-9 font-extrabold md:text-[32px] md:leading-10">{title}</h1>
          <Badge variant="neutral" className="bg-background px-2 py-0 font-mono font-bold">Last 7 days</Badge>
        </header>
        <main id="dashboard-content" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 outline-none min-[390px]:px-5 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
