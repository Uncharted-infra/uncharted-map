"use client";

import { useRef, useState } from "react";
import { kitOrders } from "@/lib/data/design-kit";
import { Button, Price, StatusBadge } from "./controls";
import { MotionList } from "./motion";
import { MotionSurface } from "./motion-surface";

export function MotionSpecimens() {
  const nextId = useRef(3);
  const [lines, setLines] = useState(() => kitOrders.slice(0, 2));
  const [queue, setQueue] = useState(() => kitOrders.slice(0, 2));
  return <div className="uc-grid">
    <div className="uc-demo-surface uc-stack"><h3>Cart-like list changes</h3>
      <p className="uc-help">Animation specimen only. No shop, cart or checkout service is connected.</p>
      <div className="uc-demo-row"><Button variant="neutral" disabled={lines.length >= 5} onClick={() => {
        const id = nextId.current++;
        setLines(current => [...current, { ...kitOrders[(id - 1) % kitOrders.length], id: `specimen-${id}` }]);
      }}>Add specimen item</Button><Button variant="neutral" disabled={!lines.length} onClick={() => setLines(current => current.slice(0, -1))}>Remove last item</Button></div>
      <p className="uc-mono" role="status">{lines.length} specimen items · <Price cents={lines.reduce((sum, line) => sum + line.cents, 0)} /></p>
      <MotionList label="Animated item specimens" items={lines.map(line => ({ id: line.id, content: <div className="uc-demo-surface uc-between"><span>{line.item}</span><Price cents={line.cents} /></div> }))} />
      {!lines.length && <p>No specimen items.</p>}
    </div>
    <div className="uc-demo-surface uc-stack"><h3>Pickup-like status changes</h3>
      <p className="uc-help">Stable order, immediate status. Collected specimens leave the list.</p>
      <div className="uc-demo-row"><Button variant="neutral" disabled={!queue.length} onClick={() => setQueue(current => current[0]?.status === "Ready" ? current.slice(1) : current.map((order, index) => index ? order : { ...order, status: "Ready" }))}>Advance first pickup</Button><Button variant="neutral" onClick={() => setQueue(kitOrders.slice(0, 2))}>Reset pickup specimens</Button></div>
      <p className="uc-mono" role="status">{queue.length} awaiting pickup · {queue.filter(order => order.status === "Ready").length} ready</p>
      <MotionList label="Animated pickup specimens" items={queue.map(order => ({ id: order.id, content: <div className="uc-demo-surface uc-between"><span>{order.id}</span><MotionSurface key={order.status}><StatusBadge tone={order.status === "Ready" ? "info" : "neutral"}>{order.status}</StatusBadge></MotionSurface></div> }))} />
      {!queue.length && <p>All specimen pickups collected.</p>}
    </div>
  </div>;
}
