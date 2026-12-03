"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatPrice } from "@/components/ui/price";

export function SalesChart({ rows }: { rows: { date: string; grossCents: number }[] }) {
  return <figure className="uc-sales-chart"><figcaption className="uc-between"><strong>Gross sales by day</strong><span className="uc-mono">Demo · USD</span></figcaption><div className="uc-chart-frame"><ResponsiveContainer width="100%" height="100%" minWidth={0}><BarChart data={rows} accessibilityLayer margin={{ top: 20, left: 0, right: 8, bottom: 0 }}><CartesianGrid stroke="#E6D2A6" vertical={false} /><XAxis dataKey="date" tickFormatter={date => String(date).slice(5)} tick={{ fill: "#000", fontSize: 11 }} axisLine={{ stroke: "#000" }} tickLine={false} /><YAxis width={64} tickFormatter={value => `$${Number(value) / 100}`} tick={{ fill: "#000", fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip formatter={value => [formatPrice(Number(value)), "Gross sales"]} contentStyle={{ border: "2px solid #000", borderRadius: 8, boxShadow: "4px 4px #000", color: "#000" }} cursor={{ fill: "#E6D2A6" }} /><Bar dataKey="grossCents" fill="#3D8BFF" stroke="#000" strokeWidth={2} radius={[3, 3, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div><p className="uc-help">Fictional completed-order history. The same values appear in the daily source table.</p></figure>;
}
