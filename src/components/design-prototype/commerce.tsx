"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingBag, Sparkles } from "lucide-react";
import { Alert, Button, Card, CardContent, Checkbox, EmptyState, Field, Price, Select, StatusBadge } from "@/components/shared-kit/controls";
import { cartTotals, previewMenu, previewShop, prototypePath } from "@/lib/data/design-prototype";
import { usePrototype } from "./provider";
import { MotionList } from "@/components/shared-kit/motion";
import { ScreenHeading } from "./common";

function OrderTotals() {
  const { cart } = usePrototype();
  const totals = cartTotals(cart);
  return <dl className="uc-money-list"><div><dt>Subtotal</dt><dd><Price cents={totals.subtotalCents} /></dd></div><div><dt>Illustrative tax · 8%</dt><dd><Price cents={totals.taxCents} /></dd></div><div><dt>Demo total · USD</dt><dd><Price cents={totals.totalCents} /></dd></div></dl>;
}

export function ShopScreen({ notify }: { notify: (message: string) => void }) {
  const { cart, setQuantity } = usePrototype();
  const quantity = cart.reduce((sum, line) => sum + line.quantity, 0);
  return <div className="uc-stack uc-proto-stack"><div className="uc-shop-hero"><p className="uc-eyebrow">A fictional customer journey · not a marketplace</p><h1>A little joy,<br />made for pickup.</h1><p>{previewShop.name} · a demo shop with a menu full of good things.</p><Link className="uc-proto-button uc-proto-button-neutral" href={prototypePath("cart")}><ShoppingBag size={16} />Demo cart ({quantity})</Link><div className="uc-shop-art" aria-hidden="true"><Sparkles size={62} /><span>made<br />with joy.</span></div></div><Alert title="A design prototype, not a live shop" tone="neutral">You cannot place a real order, pay or reserve anything here. Prices, availability, tax and pickup times are fictional examples.</Alert><div className="uc-shop-grid">{previewMenu.map(item => <Card key={item.id}><div className={`uc-product-art uc-product-art-${item.art}`} aria-hidden="true"><span>{item.name.split(" ")[0]}<br />{item.id === "vanilla" ? "bean." : item.id === "cookies" ? "cookies." : item.id === "cake" ? "cake." : "shortcake."}</span><Sparkles size={46} /></div><CardContent><div className="uc-stack"><div className="uc-between"><h2>{item.name}</h2><Price cents={item.priceCents} /></div><p>{item.description}</p><StatusBadge tone={item.available ? "neutral" : "muted"}>{item.available ? "Available for demo pickup" : "Sold out in this specimen"}</StatusBadge><Button className="w-full" disabled={!item.available || (cart.find(line => line.id === item.id)?.quantity ?? 0) >= 12} onClick={() => { setQuantity(item.id, (cart.find(line => line.id === item.id)?.quantity ?? 0) + 1); notify(`${item.name} added to the demo cart. Nothing reserved.`); }}><Plus />{item.available ? "Add to demo cart" : "Sold out"}</Button></div></CardContent></Card>)}</div></div>;
}

export function CartScreen() {
  const { cart, setQuantity } = usePrototype();
  const heading = useRef<HTMLHeadingElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const updateQuantity = (id: string, quantity: number, name: string) => {
    if (quantity <= 0) heading.current?.focus({ preventScroll: true });
    setQuantity(id, quantity);
    setAnnouncement(quantity <= 0 ? `${name} removed from the demo cart.` : `${name}: ${quantity} in the demo cart.`);
  };
  return <div className="uc-stack uc-proto-stack"><ScreenHeading titleRef={heading} eyebrow="Customer journey specimen" title="A few good choices.">A cart design only. Quantities are local; nothing is held or reserved.</ScreenHeading><p className="sr-only" role="status">{announcement}</p><div className={cart.length ? "uc-checkout-layout" : undefined}><div className="uc-stack"><MotionList label="Demo cart items" items={cart.map(line => {
    const item = previewMenu.find(item => item.id === line.id)!;
    return { id: line.id, content: <Card><CardContent><div className="uc-cart-line"><div className={`uc-product-stamp uc-product-art-${item.art}`} aria-hidden="true"><ShoppingBag /></div><div className="uc-stack"><strong>{item.name}</strong><Price cents={item.priceCents} /><div className="uc-actions"><Button size="icon-lg" variant="neutral" aria-label={`Decrease ${item.name}`} onClick={() => updateQuantity(item.id, line.quantity - 1, item.name)}><Minus /></Button><span className="uc-mono">{line.quantity}</span><Button size="icon-lg" variant="neutral" aria-label={`Increase ${item.name}`} disabled={line.quantity >= 12} onClick={() => updateQuantity(item.id, line.quantity + 1, item.name)}><Plus /></Button><Button variant="neutral" onClick={() => updateQuantity(item.id, 0, item.name)}>Remove {item.name}</Button></div></div><Price cents={item.priceCents * line.quantity} /></div></CardContent></Card> };
  })} />{!cart.length ? <EmptyState title="Your demo cart is empty" action={<Link className="uc-proto-button" href={prototypePath("shop")}>Explore the demo menu ↗</Link>}>Add something from the fictional menu to review quantities and totals.</EmptyState> : <Link href={prototypePath("shop")} className="uc-proto-link">Keep exploring the demo menu ↗</Link>}</div>{!!cart.length && <aside className="uc-demo-surface uc-stack"><h2>Your demo order</h2><OrderTotals /><p className="uc-help">Pickup only · no delivery fee · no real payment. Tax is an illustrative flat rate, not a tax calculation service.</p><Link href={prototypePath("checkout")} className="uc-proto-button">Preview checkout <ArrowRight size={16} /></Link></aside>}</div></div>;
}

export function CheckoutScreen() {
  const { cart, addOrder } = usePrototype();
  const [orderId, setOrderId] = useState("");
  const totals = cartTotals(cart);
  if (orderId) return <div className="uc-stack uc-proto-stack"><ScreenHeading eyebrow="Simulation complete" title="A demo pickup, all set.">No real order, payment, reservation or message was created.</ScreenHeading><div className="uc-demo-surface uc-stack uc-onboarding"><StatusBadge tone="info">Fictional order · {orderId}</StatusBadge><h2>Demo pickup at 12:45</h2><p>This sample order exists only in the shared in-memory prototype queue until you reload the page.</p><p className="uc-help">Production confirmation would show verified shop details, the final charged amount and a support path. None of those services are connected here.</p><Link href={prototypePath("pickup", "staff")} className="uc-proto-button">See the demo staff handoff <ArrowRight size={16} /></Link><Link href={prototypePath("shop")} className="uc-proto-link">Back to the demo menu ↗</Link></div></div>;
  return <div className="uc-stack uc-proto-stack"><ScreenHeading eyebrow="Checkout specimen · no payments" title="One last look before pickup.">This does not accept cards, call Stripe or submit a real order. Please use fictional contact details.</ScreenHeading>{!cart.length ? <EmptyState title="Add a demo item first" action={<Link className="uc-proto-button" href={prototypePath("shop")}>Explore the demo menu ↗</Link>}>You need an item to preview checkout totals.</EmptyState> : <div className="uc-checkout-layout"><Card><CardContent><form className="uc-stack" onSubmit={event => { event.preventDefault(); const values = new FormData(event.currentTarget); setOrderId(addOrder(String(values.get("name")))); }}><h2>Who’s picking up?</h2><Field name="name" label="Fictional pickup name" placeholder="Maya R." required /><Field name="email" label="Fictional email" type="email" placeholder="maya@example.com" required help="No confirmation message is sent." /><Select label="Demo pickup time" options={[{ value: "12:45", label: "Today at 12:45 (fictional)" }]} /><Alert title="No payment details needed" tone="neutral">This is a simulation. Never enter a card, bank account or real password in a design prototype.</Alert><Checkbox label="I understand no real order or payment will be created" required /><Button type="submit" size="lg">Simulate order · <Price cents={totals.totalCents} /></Button></form></CardContent></Card><aside className="uc-demo-surface uc-stack"><h2>Review your demo order</h2><ul className="uc-item-lines">{cart.map(line => <li key={line.id}><span>{line.quantity} × {previewMenu.find(item => item.id === line.id)?.name}</span><Price cents={(previewMenu.find(item => item.id === line.id)?.priceCents ?? 0) * line.quantity} /></li>)}</ul><OrderTotals /><Link href={prototypePath("cart")} className="uc-proto-link">Edit demo cart ↗</Link></aside></div>}</div>;
}
