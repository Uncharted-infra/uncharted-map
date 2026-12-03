import { createHmac, randomInt } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";
import { serverEnv } from "@/lib/env/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { createOwnerMfaEmailSender } from "./mfa-email";
import { requireOwnerMfa } from "./mfa-guard";
import { createMfaStore, type MfaIdentity } from "./mfa-store";
import { isSameOriginRequest, isSecureRequest } from "./security";

const challengeBody = z.object({}).strict();
const codeBody = z.object({ code: z.string().length(6).regex(/^[0-9]{6}$/) }).strict();

const errors = {
  UNAUTHENTICATED: [401, "Sign in required."],
  SHOP_NOT_PROVISIONED: [403, "No pilot shop is assigned to this account yet."],
  FORBIDDEN_ORIGIN: [403, "Cross-site auth requests are not allowed."],
  INVALID_INPUT: [400, "Invalid verification request."],
  RATE_LIMITED: [429, "Wait before requesting another code."],
  DAILY_LIMIT: [429, "Daily code limit reached."],
  EMAIL_UNAVAILABLE: [503, "Could not send a code right now."],
  AUTH_UNAVAILABLE: [503, "Could not complete verification right now."],
  NO_ACTIVE_CODE: [404, "No active code. Request a new one."],
  CODE_INVALID: [400, "That code is incorrect."],
  CODE_EXPIRED: [410, "That code expired. Request a new one."],
  TOO_MANY_ATTEMPTS: [429, "Too many attempts. Request a new code."],
} as const;

function reply(body: object, status = 200, retryAfterSeconds?: number) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (retryAfterSeconds !== undefined) headers.set("Retry-After", String(retryAfterSeconds));
  return Response.json(body, { status, headers });
}

function failure(code: keyof typeof errors, extra?: { retryAfterSeconds?: number; attemptsLeft?: number }) {
  const [status, message] = errors[code];
  return reply({ ok: false, code, message, ...extra }, status, extra?.retryAfterSeconds);
}

async function authenticate(request: NextRequest): Promise<MfaIdentity | "UNAUTHENTICATED" | "SHOP_NOT_PROVISIONED"> {
  if (!hasSupabaseEnv()) return "UNAUTHENTICATED";
  const client = await createClient({ secure: isSecureRequest(request) });
  const access = await requireOwnerMfa(client);
  if (access.code === "UNAUTHENTICATED" || access.code === "SHOP_NOT_PROVISIONED") return access.code;

  const { data, error } = await client.auth.getClaims();
  const claims = data?.claims;
  if (error || claims?.sub !== access.user.id || typeof claims.session_id !== "string" || !claims.session_id) {
    return "UNAUTHENTICATED";
  }
  if (!access.user.email) throw new Error("Owner account email is unavailable.");
  return {
    userId: access.user.id,
    sessionId: claims.session_id,
    email: access.user.email.toLowerCase(),
    verified: access.code === "VERIFIED",
  };
}

function maskEmail(email: string) {
  const at = email.lastIndexOf("@");
  return `${email[0]}***${email.slice(at)}`;
}

export function hashOwnerMfaCode(secret: string, identity: Pick<MfaIdentity, "sessionId" | "userId">, code: string) {
  return createHmac("sha256", secret)
    .update(JSON.stringify([identity.userId, identity.sessionId, code]))
    .digest("hex");
}

function getSecret() {
  const secret = serverEnv().OWNER_MFA_HMAC_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("MFA hashing is unavailable.");
  return secret;
}

export function createOwnerMfaHandlers({
  getIdentity = authenticate,
  getStore = createMfaStore,
  getEmailSender = createOwnerMfaEmailSender,
  getHmacSecret = getSecret,
  generateCode = () => String(randomInt(1_000_000)).padStart(6, "0"),
} = {}) {
  return {
    async challenge(request: NextRequest) {
      if (!isSameOriginRequest(request, { requireJsonContentType: true })) return failure("FORBIDDEN_ORIGIN");
      try {
        const identity = await getIdentity(request);
        if (typeof identity === "string") return failure(identity);
        if (!challengeBody.safeParse(await request.json().catch(() => null)).success) return failure("INVALID_INPUT");
        let emailSender;
        try {
          emailSender = getEmailSender();
        } catch {
          return failure("EMAIL_UNAVAILABLE");
        }

        const store = getStore();
        const code = generateCode();
        const hash = hashOwnerMfaCode(getHmacSecret(), identity, code);
        const result = await store.reserve(identity, hash);
        if (result.code !== "SENT") return failure(result.code, { retryAfterSeconds: result.retryAfterSeconds });
        try {
          await emailSender.send(identity.email, code);
        } catch {
          await store.cancel(identity, hash).catch(() => {});
          return failure("EMAIL_UNAVAILABLE");
        }
        return reply({ ok: true, maskedEmail: maskEmail(identity.email), expiresInSeconds: 600, resendInSeconds: 60 });
      } catch {
        return failure("AUTH_UNAVAILABLE");
      }
    },
    async verify(request: NextRequest) {
      if (!isSameOriginRequest(request, { requireJsonContentType: true })) return failure("FORBIDDEN_ORIGIN");
      try {
        const identity = await getIdentity(request);
        if (typeof identity === "string") return failure(identity);
        const input = codeBody.safeParse(await request.json().catch(() => null));
        if (!input.success) return failure("INVALID_INPUT");

        const hash = hashOwnerMfaCode(getHmacSecret(), identity, input.data.code);
        const result = await getStore().verify(identity, hash);
        if (result.code === "VERIFIED") return reply({ ok: true, next: "/dashboard" });
        if (result.code === "CODE_INVALID") return failure(result.code, { attemptsLeft: result.attemptsLeft });
        return failure(result.code);
      } catch {
        return failure("AUTH_UNAVAILABLE");
      }
    },
    async status(request: NextRequest) {
      try {
        const identity = await getIdentity(request);
        if (typeof identity === "string") return failure(identity);
        const { resendInSeconds, sendsLeftToday, dailyResetInSeconds } = await getStore().status(identity);
        return reply({
          ok: true,
          verified: identity.verified,
          maskedEmail: maskEmail(identity.email),
          resendInSeconds: sendsLeftToday > 0 ? resendInSeconds : Math.max(resendInSeconds, dailyResetInSeconds),
          sendsLeftToday,
        });
      } catch {
        return failure("AUTH_UNAVAILABLE");
      }
    },
  };
}

export const ownerMfaHandlers = createOwnerMfaHandlers();
