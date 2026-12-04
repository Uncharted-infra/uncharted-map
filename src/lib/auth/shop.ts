// server-only: uses the Supabase server client (cookies) — do not import from client components.

import { cache } from "react";
import { redirect } from "next/navigation";
import { requireOwnerMfa } from "./mfa-guard";
import {
  evaluateOwnerAccess,
  MfaRequiredError,
  UnprovisionedOwnerError,
  type OwnerAccessResult,
} from "@/lib/auth/owner";
import { data } from "@/lib/data";
import type { Shop } from "@/lib/data";
import type { PilotShop } from "@/lib/pilot/contract";
import { getOwnerPilotShop } from "@/lib/pilot/read";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const MOCK_SHOP_ID = "shop-butter-rye";

function pilotShopToDashboardShop(pilotShop: PilotShop): Shop {
  return {
    id: pilotShop.id,
    slug: pilotShop.slug,
    name: pilotShop.name,
    categories: [],
    story: "",
    phone: "",
    address: pilotShop.pickupWindow?.location ?? "",
    city: "",
    state: "",
    lat: 0,
    lng: 0,
    hours: {},
    photo: null,
    status: pilotShop.paused ? "paused" : pilotShop.published ? "active" : "pending",
  };
}

export const getCurrentUser = cache(async () => {
  if (!hasSupabaseEnv()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getOwnerAccess = cache(async (): Promise<OwnerAccessResult> => {
  const configured = hasSupabaseEnv();
  if (!configured) return { status: "mock" };

  const supabase = await createClient();
  return evaluateOwnerAccess({
    hasSupabaseEnv: configured,
    getMfaAccess: () => requireOwnerMfa(supabase),
    getOwnerShop: () => getOwnerPilotShop(supabase),
  });
});

export async function requirePilotOwner(): Promise<{ user: { id: string; email?: string | null }; shop: PilotShop }> {
  const access = await getOwnerAccess();
  if (access.status === "unauthenticated") {
    redirect("/login");
  }
  if (access.status === "mfa_required") {
    throw new MfaRequiredError();
  }
  if (access.status !== "authorized") {
    throw new UnprovisionedOwnerError();
  }
  return { user: access.user, shop: access.shop };
}

export const getCurrentShop = cache(async (): Promise<Shop | null> => {
  const access = await getOwnerAccess();
  if (access.status === "mock") {
    return data.getShop(MOCK_SHOP_ID);
  }
  if (access.status === "authorized") {
    return pilotShopToDashboardShop(access.shop);
  }
  // Never fall back to mock/demo data when Supabase auth is active.
  return null;
});

export async function requireShop(): Promise<Shop> {
  const access = await getOwnerAccess();
  if (access.status === "mock") {
    const shop = await data.getShop(MOCK_SHOP_ID);
    if (!shop) throw new Error("Mock shop not found");
    return shop;
  }
  if (access.status === "unauthenticated") {
    redirect("/login");
  }
  if (access.status === "mfa_required") {
    throw new MfaRequiredError();
  }
  if (access.status === "unprovisioned") {
    throw new UnprovisionedOwnerError();
  }
  return pilotShopToDashboardShop(access.shop);
}
