import { z } from "zod";
import { isProductionSupabaseUrl } from "./supabase-target";

const appEnvSchema = z.enum(["development", "preview", "production"]);
const optionalSecret = z.preprocess((value) => value === "" ? undefined : value, z.string().optional());

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: optionalSecret,
  STRIPE_SECRET_KEY: optionalSecret,
  STRIPE_WEBHOOK_SECRET: optionalSecret,
  TWILIO_ACCOUNT_SID: optionalSecret,
  TWILIO_AUTH_TOKEN: optionalSecret,
  TWILIO_FROM_NUMBER: optionalSecret,
  TURNSTILE_SECRET_KEY: optionalSecret,
  RESEND_API_KEY: optionalSecret,
  OWNER_MFA_HMAC_SECRET: optionalSecret,
  LLM_API_KEY: optionalSecret,
  GEMINI_API_KEY: optionalSecret,
});

export const serverSecretNames = serverEnvSchema.keyof().options;

export function appEnv(): z.infer<typeof appEnvSchema> {
  return appEnvSchema.catch("development").parse(process.env.VERCEL_ENV);
}

export function serverEnv() {
  if (typeof window !== "undefined") {
    throw new Error("Server environment is not available in the browser.");
  }

  const values = serverEnvSchema.parse(process.env);
  const environment = appEnv();

  if (environment !== "production" && values.STRIPE_SECRET_KEY?.startsWith("sk_live_")) {
    throw new Error("Live Stripe keys are only allowed in production.");
  }
  if (environment === "preview" && isProductionSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)) {
    throw new Error("Preview must use staging Supabase, not production.");
  }

  return values;
}
