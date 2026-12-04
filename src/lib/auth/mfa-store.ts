import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { serverEnv } from "@/lib/env/server";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseUrl } from "@/lib/supabase/env";

const reserveResult = z.discriminatedUnion("code", [
  z.object({ code: z.literal("SENT") }),
  z.object({ code: z.literal("RATE_LIMITED"), retryAfterSeconds: z.number().int().positive() }),
  z.object({ code: z.literal("DAILY_LIMIT"), retryAfterSeconds: z.number().int().positive() }),
]);

const verifyResult = z.union([
  z.object({ code: z.enum(["VERIFIED", "NO_ACTIVE_CODE", "CODE_EXPIRED", "TOO_MANY_ATTEMPTS"]) }),
  z.object({ code: z.literal("CODE_INVALID"), attemptsLeft: z.number().int().min(1).max(4) }),
]);

const sendState = z.object({
  sendsLeftToday: z.number().int().min(0).max(10),
  resendInSeconds: z.number().int().nonnegative(),
  dailyResetInSeconds: z.number().int().positive(),
});

export interface MfaIdentity {
  userId: string;
  sessionId: string;
  email: string;
  verified: boolean;
}

export interface MfaStore {
  reserve: (identity: MfaIdentity, codeHash: string) => Promise<z.infer<typeof reserveResult>>;
  cancel: (identity: MfaIdentity, codeHash: string) => Promise<void>;
  verify: (identity: MfaIdentity, codeHash: string) => Promise<z.infer<typeof verifyResult>>;
  status: (identity: MfaIdentity) => Promise<z.infer<typeof sendState>>;
}

export function createMfaStore(): MfaStore {
  const key = serverEnv().SUPABASE_SERVICE_ROLE_KEY;
  const url = supabaseUrl();
  if (!key || !url) throw new Error("MFA storage is unavailable.");
  const db = createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  return {
    async reserve(identity, codeHash) {
      const { data, error } = await db.rpc("owner_mfa_reserve", {
        p_user_id: identity.userId,
        p_session_id: identity.sessionId,
        p_email: identity.email,
        p_code_hash: codeHash,
      });
      if (error) throw error;
      return reserveResult.parse(data);
    },
    async cancel(identity, codeHash) {
      const { error } = await db.rpc("owner_mfa_cancel", {
        p_session_id: identity.sessionId, p_code_hash: codeHash,
      });
      if (error) throw error;
    },
    async verify(identity, codeHash) {
      const { data, error } = await db.rpc("owner_mfa_verify", {
        p_user_id: identity.userId,
        p_session_id: identity.sessionId,
        p_code_hash: codeHash,
      });
      if (error) throw error;
      return verifyResult.parse(data);
    },
    async status(identity) {
      const { data, error } = await db.rpc("owner_mfa_send_state", {
        p_email: identity.email, p_now: new Date().toISOString(),
      });
      if (error) throw error;
      return sendState.parse(data);
    },
  };
}
