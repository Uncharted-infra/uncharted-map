export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?: "cooldown" | "email_limit" | "ip_limit";
}

export interface AuthOtpRateLimitConfig {
  windowMs: number;
  maxPerEmail: number;
  maxPerIp: number;
  emailCooldownMs: number;
  maxEntries?: number;
}

export const DEFAULT_OTP_RATE_LIMIT: AuthOtpRateLimitConfig = {
  windowMs: 15 * 60 * 1000,
  maxPerEmail: 3,
  maxPerIp: 10,
  emailCooldownMs: 60 * 1000,
  maxEntries: 5_000,
};

export const DEFAULT_VERIFY_RATE_LIMIT: AuthOtpRateLimitConfig = {
  windowMs: 15 * 60 * 1000,
  maxPerEmail: 6,
  maxPerIp: 20,
  emailCooldownMs: 0,
  maxEntries: 5_000,
};

export class AuthOtpRateLimiter {
  private readonly emailHits = new Map<string, number[]>();
  private readonly ipHits = new Map<string, number[]>();
  private readonly config: AuthOtpRateLimitConfig;

  constructor(config: AuthOtpRateLimitConfig = DEFAULT_OTP_RATE_LIMIT) {
    this.config = config;
  }

  checkAndConsume(
    input: { email: string; ip: string },
    nowMs = Date.now(),
  ): RateLimitDecision {
    const emailKey = input.email.trim().toLowerCase();
    const ipKey = input.ip.trim() || "unknown";
    const cutoff = nowMs - this.config.windowMs;

    this.pruneMap(this.emailHits, cutoff);
    this.pruneMap(this.ipHits, cutoff);

    const emailTimestamps = (this.emailHits.get(emailKey) ?? []).filter((ts) => ts > cutoff);
    const ipTimestamps = (this.ipHits.get(ipKey) ?? []).filter((ts) => ts > cutoff);

    if (this.config.emailCooldownMs > 0 && emailTimestamps.length > 0) {
      const lastTs = emailTimestamps[emailTimestamps.length - 1];
      const elapsed = nowMs - lastTs;
      if (elapsed < this.config.emailCooldownMs) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((this.config.emailCooldownMs - elapsed) / 1000)),
          reason: "cooldown",
        };
      }
    }

    if (emailTimestamps.length >= this.config.maxPerEmail) {
      const oldest = emailTimestamps[0];
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((oldest + this.config.windowMs - nowMs) / 1000)),
        reason: "email_limit",
      };
    }

    if (ipTimestamps.length >= this.config.maxPerIp) {
      const oldest = ipTimestamps[0];
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((oldest + this.config.windowMs - nowMs) / 1000)),
        reason: "ip_limit",
      };
    }

    emailTimestamps.push(nowMs);
    ipTimestamps.push(nowMs);
    this.emailHits.set(emailKey, emailTimestamps);
    this.ipHits.set(ipKey, ipTimestamps);

    return { allowed: true, retryAfterSeconds: 0 };
  }

  reset() {
    this.emailHits.clear();
    this.ipHits.clear();
  }

  private pruneMap(store: Map<string, number[]>, cutoff: number) {
    const maxEntries = this.config.maxEntries ?? 5_000;
    if (store.size < maxEntries) return;
    for (const [key, timestamps] of store.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        store.delete(key);
      } else {
        store.set(key, active);
      }
    }
  }
}

export const authOtpRateLimiter = new AuthOtpRateLimiter(DEFAULT_OTP_RATE_LIMIT);
export const authVerifyRateLimiter = new AuthOtpRateLimiter(DEFAULT_VERIFY_RATE_LIMIT);

export function extractClientIp(headers: Pick<Headers, "get">): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}
