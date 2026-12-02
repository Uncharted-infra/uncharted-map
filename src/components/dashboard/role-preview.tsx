"use client";

import { createContext, useCallback, useContext, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";
import { parseRolePreview, type DashboardRole, type PreviewAccess } from "@/lib/data/dashboard-roles";
import type { DashboardOrder } from "@/lib/data/dashboard-orders";

const changed = "uncharted-role-preview";
const fallback = new Map<string, string>();

function subscribe(onChange: () => void) {
  window.addEventListener(changed, onChange);
  return () => window.removeEventListener(changed, onChange);
}

export function useStoredRolePreview(shopId: string) {
  const key = `uncharted:role-preview:${shopId}`;
  const getSnapshot = useCallback(() => {
    try { return fallback.get(key) ?? window.sessionStorage.getItem(key) ?? "owner:active"; }
    catch { return fallback.get(key) ?? "owner:active"; }
  }, [key]);
  const value = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const update = useCallback((role: DashboardRole, access: PreviewAccess = "active") => {
    const next = `${role}:${access}`;
    fallback.set(key, next);
    try { window.sessionStorage.setItem(key, next); } catch { /* Demo still works without storage. */ }
    window.dispatchEvent(new Event(changed));
  }, [key]);
  return { ...parseRolePreview(value), hydrated: value !== null, update };
}

export const RolePreviewContext = createContext<{
  role: DashboardRole;
  setAccess: (access: PreviewAccess) => void;
  pickupOrders: DashboardOrder[];
  setPickupOrders: Dispatch<SetStateAction<DashboardOrder[]>>;
} | null>(null);

export function useRolePreview() {
  const context = useContext(RolePreviewContext);
  if (!context) throw new Error("Role preview requires the dashboard shell");
  return context;
}
