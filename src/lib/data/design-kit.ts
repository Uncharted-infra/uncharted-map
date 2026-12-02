import type { ToolCall } from "@/components/shared-kit/controls";

// Fictional, static specimens only. Never connected to customer or shop records.
export const kitColors = [
  { name: "Sand", hex: "#F3E5C8", token: "background" },
  { name: "Deep sand", hex: "#E6D2A6", token: "sand-deep" },
  { name: "Paper", hex: "#FFFFFF", token: "secondary-background" },
  { name: "Ink", hex: "#000000", token: "foreground" },
  { name: "Red", hex: "#FF4B4B", token: "main" },
  { name: "Blue", hex: "#3D8BFF", token: "blue" },
] as const;

export const kitToolCalls: ToolCall[] = [
  { id: "read", label: "Read completed orders", detail: "Demo dataset · last 30 days · 246 records", status: "succeeded", duration: "0.4 seconds" },
  { id: "forecast", label: "Run flavor forecast", detail: "Demo forecast · next 7 days · not a guarantee", status: "succeeded", duration: "1.2 seconds" },
];

export const kitOrders = [
  { id: "DEMO-1042", name: "Maya R.", item: "Strawberry shortcake × 1", cents: 1800, status: "Ready" },
  { id: "DEMO-1043", name: "Alex K.", item: "Vanilla bean pint × 2", cents: 2400, status: "Preparing" },
  { id: "DEMO-1044", name: "Sam T.", item: "Chocolate cookie box × 1", cents: 1600, status: "New" },
];

export const kitSections = [
  ["foundations", "Foundations"], ["buttons", "Buttons"], ["fields", "Fields & selection"],
  ["surfaces", "Cards & metrics"], ["feedback", "Status & feedback"], ["navigation", "Navigation & tabs"],
  ["overlays", "Dialogs & overlays"], ["tables", "Tables & data"], ["agent", "Agent patterns"],
  ["access", "Roles & empty states"], ["motion", "Motion & loading"],
] as const;
