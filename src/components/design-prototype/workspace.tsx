"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Check, ChevronRight, ClipboardList, Home, LayoutGrid, Menu, Package, Settings, ShoppingBag, MessagesSquare, Users, Wallet, X } from "lucide-react";
import { Button, NavigationItem, Select, Sheet, StatusBadge } from "@/components/shared-kit/controls";
import { canPreview, previewHome, previewShop, prototypePath, prototypeScreens, type PreviewRole, type PreviewState, type PrototypeScreen } from "@/lib/data/design-prototype";
import { AccessState, DataBoundary, DemoNotice } from "./common";
import { OverviewScreen, OrdersScreen, PickupScreen, MenuScreen, InventoryScreen, ReportsScreen } from "./operations";
import { AgentScreen } from "./agent";
import { AdminScreen } from "./admin";
import { FinanceScreen } from "./finance";
import { AuthScreen, OnboardingScreen } from "./auth";
import { CartScreen, CheckoutScreen, ShopScreen } from "./commerce";

const navItems = [
  { screen: "owner", label: "Overview", icon: <Home /> },
  { screen: "agent", label: "Ask Uncharted", icon: <MessagesSquare /> },
  { screen: "orders", label: "Orders", icon: <ShoppingBag /> },
  { screen: "pickup", label: "Pickup queue", icon: <ClipboardList /> },
  { screen: "menu", label: "Menu", icon: <LayoutGrid /> },
  { screen: "inventory", label: "Inventory", icon: <Package /> },
  { screen: "reports", label: "Operational reports", icon: <BarChart3 /> },
  { screen: "finance", label: "Financial reporting", icon: <Wallet /> },
  { screen: "admin", label: "Shop admin center", icon: <Settings /> },
] as const;

export function PrototypeWorkspace({ screen, role }: { screen: PrototypeScreen; role: PreviewRole }) {
  const router = useRouter();
  const [state, setState] = useState<PreviewState>("normal");
  const [message, setMessage] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const external = ["auth", "onboarding", "shop", "cart", "checkout"].includes(screen);
  const title = prototypeScreens.find(item => item.id === screen)!.title;
  const notify = (text: string) => setMessage(text);
  const navigation = <nav className="uc-stack" aria-label="Shop navigation">{navItems.filter(item => role === "staff" ? item.screen === "pickup" : canPreview(role, item.screen)).map(item => {
    const target = item.screen === "owner" ? previewHome(role) : item.screen;
    const current = target === screen || item.screen === "owner" && ["owner", "manager", "staff"].includes(screen) || role === "staff" && screen === "staff";
    return <NavigationItem key={item.screen} href={prototypePath(target, role)} current={current} icon={item.icon}>{item.label}</NavigationItem>;
  })}</nav>;
  const content = !canPreview(role, screen) || screen === "access" ? <AccessState role={role} /> : screen === "agent" ? <AgentScreen state={state} onRetry={() => setState("normal")} notify={notify} /> : <DataBoundary state={state} onRetry={() => setState("normal")}>{screen === "owner" || screen === "manager" || screen === "staff" ? <OverviewScreen role={role} notify={notify} /> : screen === "orders" ? <OrdersScreen role={role} notify={notify} /> : screen === "pickup" ? <PickupScreen role={role} notify={notify} /> : screen === "menu" ? <MenuScreen role={role} notify={notify} /> : screen === "inventory" ? <InventoryScreen role={role} notify={notify} /> : screen === "reports" ? <ReportsScreen /> : screen === "finance" ? <FinanceScreen notify={notify} /> : screen === "admin" ? <AdminScreen notify={notify} /> : screen === "auth" ? <AuthScreen /> : screen === "onboarding" ? <OnboardingScreen /> : screen === "shop" ? <ShopScreen notify={notify} /> : screen === "cart" ? <CartScreen /> : <CheckoutScreen />}</DataBoundary>;
  return <><a href="#prototype-main" className="uc-skip-link">Skip to screen content</a><header className="uc-workspace-header"><div className="uc-demo-row"><Link href="/design-system/screens" className="uc-wordmark">uncharted</Link><span className="uc-workspace-crumb"><ChevronRight size={16} />{external ? "Journey preview" : previewShop.name}</span></div><div className="uc-demo-row"><StatusBadge>{external ? "Design preview" : `${role} preview`}</StatusBadge>{!external && <Sheet title="Your workspace" description="Navigation for the selected preview role. This is not a real signed-in session." side="left" open={mobileOpen} onOpenChange={setMobileOpen} trigger={<Button variant="neutral" size="icon-lg" className="uc-mobile-menu-button" aria-label="Open workspace navigation"><Menu /></Button>}>{navigation}</Sheet>}</div></header><div className={external ? "uc-workspace-body uc-workspace-external" : "uc-workspace-body"}>{!external && <aside className="uc-workspace-sidebar"><div><p className="uc-eyebrow">{previewShop.name}</p><p className="uc-help">{role === "staff" ? "Counter workspace" : "Your shop’s workspace"}</p></div>{navigation}<div className="uc-sidebar-footer"><Users size={20} /><p className="uc-help">{role === "owner" ? "Owner access · all shop tools" : role === "manager" ? "Manager access · daily operations" : "Staff access · pickup only"}</p><Link href={prototypePath("auth", role)} className="uc-proto-link">Preview account access ↗</Link></div></aside>}<main id="prototype-main" className="uc-workspace-main" tabIndex={-1}><div className="uc-preview-controls"><span className="uc-eyebrow">Design controls</span>{!external && <Select label="Preview role (not authentication)" value={role} onChange={event => { const nextRole = event.target.value as PreviewRole; const nextScreen = ["owner", "manager", "staff"].includes(screen) ? previewHome(nextRole) : screen; router.push(prototypePath(nextScreen, nextRole)); }} options={[{ value: "owner", label: "Owner" }, { value: "manager", label: "Manager" }, { value: "staff", label: "Staff" }]} />}<Select label={screen === "agent" ? "Answer state" : "Screen state"} value={state} onChange={event => setState(event.target.value as PreviewState)} options={[{ value: "normal", label: "Ready" }, { value: "loading", label: "Loading" }, { value: "empty", label: "Empty" }, { value: "error", label: screen === "agent" ? "Partial tool failure" : "Load failed" }]} /><Link className="uc-proto-link" href="/design-system/screens">All screens ↗</Link></div><div className="uc-screen-content" aria-label={title}>{content}</div><footer className="uc-screen-footer"><DemoNotice /><p className="uc-help">Roles are visual specimens only. Private shop data must be protected by server authorization and shop-scoped RLS in the real product.</p></footer></main></div><div aria-live="polite" aria-atomic="true">{message && <div className="uc-toast"><Check size={20} aria-hidden="true" /><p>{message}</p><Button size="icon-lg" variant="neutral" aria-label="Dismiss preview notification" onClick={() => setMessage("")}><X /></Button></div>}</div></>;
}
