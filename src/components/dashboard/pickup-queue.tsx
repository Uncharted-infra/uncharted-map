"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Checkbox, EmptyState, Select, Skeleton, StatusBadge } from "@/components/shared-kit/controls";
import { getDashboardOrders, type DashboardOrder } from "@/lib/data/dashboard-orders";
import { nextPickupStatus } from "@/lib/data/role-operations";
import { useRolePreview } from "@/components/dashboard/role-preview";

type DataState = "ready" | "loading" | "empty" | "error";

export function PickupQueue() {
  const { pickupOrders: orders, setPickupOrders: setOrders } = useRolePreview();
  const [dataState, setDataState] = useState<DataState>("ready");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failNext, setFailNext] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function advance(order: DashboardOrder) {
    const next = nextPickupStatus(order.status);
    if (!next || pending) return;
    setPending(order.id);
    setError(null);
    const shouldFail = failNext;
    setFailNext(false);
    timer.current = setTimeout(() => {
      setPending(null);
      if (shouldFail) {
        setError(`${order.id} was not updated. Its status is still ${order.status}. Try the action again.`);
        return;
      }
      setOrders(current => current.map(item => item.id === order.id ? { ...item, status: next } : item));
      setAnnouncement(`${order.id} marked ${next.toLowerCase()}. Demo change only.`);
    }, 700);
  }

  const active = orders.filter(order => order.status !== "Picked up");
  const completed = orders.filter(order => order.status === "Picked up");
  const ready = active.filter(order => order.status === "Ready").length;

  function renderOrder(order: DashboardOrder) {
    const next = nextPickupStatus(order.status);
    return <Card key={order.id} className="min-w-0 gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words font-display text-2xl font-extrabold">{order.id} · {order.customer}</h3>
          <p className="mt-1 font-mono text-sm font-bold">Pickup {order.pickup}</p>
        </div>
        <StatusBadge tone={order.status === "Ready" ? "info" : order.status === "Preparing" ? "attention" : "neutral"}>{order.status}</StatusBadge>
      </div>
      <p className="break-words text-sm">{order.items}</p>
      <div className="flex flex-wrap gap-3">
        <Button variant="neutral" className="min-h-11" aria-expanded={selected === order.id} onClick={() => setSelected(selected === order.id ? null : order.id)}>{selected === order.id ? "Hide details" : "Order details"}<span className="sr-only"> for {order.id}</span></Button>
        {next && <Button className="min-h-11" disabled={pending !== null} aria-busy={pending === order.id} onClick={() => advance(order)}>{pending === order.id ? "Saving…" : next === "Ready" ? "Mark ready" : "Mark picked up"}<span className="sr-only"> for {order.id}</span></Button>}
      </div>
      {selected === order.id && <div className="space-y-2 border-t-2 border-border pt-3 text-sm"><p><strong>Customer:</strong> {order.customer}</p><p><strong>Items:</strong> {order.items}</p><p><strong>Pickup:</strong> {order.pickup} · Counter collection</p><p>Confirm the order number and items with the customer before handoff.</p></div>}
    </Card>;
  }

  return <div className="space-y-6">
    <p className="text-sm text-muted-foreground">Fictional pickup snapshot · Demo updates last until reload, not in a live shop.</p>
    <div className="flex flex-wrap items-end gap-4 rounded-base border-2 border-border bg-background p-4">
      <Select label="Preview queue state" value={dataState} disabled={pending !== null} onChange={event => { setDataState(event.target.value as DataState); setSelected(null); setError(null); }} options={[{ value: "ready", label: "Sample orders" }, { value: "loading", label: "Loading" }, { value: "empty", label: "Empty" }, { value: "error", label: "Load failed" }]} />
      <Checkbox label="Fail next demo update" checked={failNext} disabled={pending !== null} onChange={event => setFailNext(event.target.checked)} />
    </div>
    <div role="status" aria-live="polite" className="sr-only">{announcement}</div>
    {error && <Alert title="Status update failed" tone="attention" urgent>{error}</Alert>}
    {dataState === "loading" ? <div role="status" aria-busy="true" className="space-y-4"><p>Loading pickup queue…</p><Skeleton className="h-40" /><Button variant="neutral" onClick={() => setDataState("ready")}>Finish loading preview</Button></div>
      : dataState === "error" ? <Alert title="Pickup queue unavailable" tone="attention" urgent><p>No order statuses were changed.</p><Button className="mt-3" onClick={() => setDataState("ready")}>Retry queue</Button></Alert>
      : dataState === "empty" || active.length === 0 ? <EmptyState title="The counter is clear" action={<Button variant="neutral" onClick={() => { setOrders(getDashboardOrders().orders); setDataState("ready"); }}>Restore sample orders</Button>}>No pickups are waiting. Completed pickups appear below.</EmptyState>
      : <section aria-label="Active pickups" className="space-y-4"><p className="font-mono text-sm font-bold">{ready} ready · {active.length - ready} preparing</p><div className="grid min-w-0 gap-4 xl:grid-cols-2">{active.map(renderOrder)}</div></section>}
    {dataState === "ready" && completed.length > 0 && <Card><CardHeader><CardTitle><h2>Picked up · {completed.length}</h2></CardTitle></CardHeader><CardContent><ul className="space-y-3">{completed.map(order => <li key={order.id} className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-bold">{order.id} · {order.customer}</span><span>{order.items}</span><span className="font-mono">Pickup {order.pickup}</span></li>)}</ul></CardContent></Card>}
  </div>;
}
