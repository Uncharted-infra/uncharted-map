import { NextResponse } from "next/server";
import type { PilotShop } from "@/lib/pilot/contract";

export type AssuranceLevel = "aal1" | "aal2";

export interface AuthenticatedOwnerUser {
  id: string;
  email?: string | null;
}

export interface OwnerAccessOptions {
  /**
   * Ready for TID-40 SMS MFA enforcement: when true, sessions below `aal2`
   * receive `{ status: "mfa_required" }` (HTTP 403 `MFA_REQUIRED`).
   */
  requireMfa?: boolean;
}

export type OwnerAccessResult =
  | { status: "mock" }
  | { status: "unauthenticated" }
  | {
      status: "mfa_required";
      user: AuthenticatedOwnerUser;
      currentLevel: AssuranceLevel | null;
      nextLevel: AssuranceLevel | null;
    }
  | { status: "unprovisioned"; user: AuthenticatedOwnerUser }
  | {
      status: "authorized";
      user: AuthenticatedOwnerUser;
      shop: PilotShop;
      aal: AssuranceLevel | null;
    };

export interface OwnerAccessDeps {
  hasSupabaseEnv: boolean;
  getUser: () => Promise<AuthenticatedOwnerUser | null>;
  getAssuranceLevel: () => Promise<{
    currentLevel: AssuranceLevel | null;
    nextLevel: AssuranceLevel | null;
  }>;
  getOwnerShop: () => Promise<PilotShop | null>;
}

export async function evaluateOwnerAccess(
  deps: OwnerAccessDeps,
  options: OwnerAccessOptions = {},
): Promise<OwnerAccessResult> {
  if (!deps.hasSupabaseEnv) {
    return { status: "mock" };
  }

  const user = await deps.getUser();
  if (!user) {
    return { status: "unauthenticated" };
  }

  const { currentLevel, nextLevel } = await deps.getAssuranceLevel();
  if (options.requireMfa && currentLevel !== "aal2") {
    return {
      status: "mfa_required",
      user,
      currentLevel,
      nextLevel,
    };
  }

  const shop = await deps.getOwnerShop();
  if (!shop) {
    return { status: "unprovisioned", user };
  }

  return {
    status: "authorized",
    user,
    shop,
    aal: currentLevel,
  };
}

export class CrossShopAccessError extends Error {
  readonly code = "FORBIDDEN_SHOP_ACCESS";

  constructor(message = "Requested shop does not match the authenticated owner's shop.") {
    super(message);
    this.name = "CrossShopAccessError";
  }
}

export class UnprovisionedOwnerError extends Error {
  readonly code = "SHOP_NOT_PROVISIONED";

  constructor(message = "No pilot shop is provisioned for this account.") {
    super(message);
    this.name = "UnprovisionedOwnerError";
  }
}

export class MfaRequiredError extends Error {
  readonly code = "MFA_REQUIRED";

  constructor(message = "Two-factor verification is required for owner access.") {
    super(message);
    this.name = "MfaRequiredError";
  }
}

/**
 * Defense-in-depth application guard on top of Postgres RLS: rejects any forged
 * request targeting a different shop ID than the verified `shop_members` row.
 */
export function assertOwnerShopId(authorizedShop: Pick<PilotShop, "id">, requestedShopId: string): void {
  if (authorizedShop.id !== requestedShopId) {
    throw new CrossShopAccessError();
  }
}

export function ownerAccessErrorResponse(
  result: Exclude<OwnerAccessResult, { status: "authorized" | "mock" }>,
): NextResponse {
  switch (result.status) {
    case "unauthenticated":
      return NextResponse.json(
        { ok: false, code: "UNAUTHENTICATED", message: "Sign in required." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    case "mfa_required":
      return NextResponse.json(
        { ok: false, code: "MFA_REQUIRED", message: "Two-factor verification required." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    case "unprovisioned":
      return NextResponse.json(
        {
          ok: false,
          code: "SHOP_NOT_PROVISIONED",
          message: "No pilot shop is assigned to this account yet.",
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
  }
}
