import { serverEnv } from "@/lib/env/server";

export interface OwnerMfaEmailSender {
  send: (recipient: string, code: string) => Promise<void>;
}

export function createOwnerMfaEmailSender(): OwnerMfaEmailSender {
  const key = serverEnv().RESEND_API_KEY;
  if (!key) throw new Error("MFA email sender is unavailable.");

  return {
    async send(recipient, code) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Uncharted <verify@mail.uncharted.sh>",
          to: [recipient],
          subject: "Your Uncharted verification code",
          text: `Your Uncharted verification code is ${code}. It expires in 10 minutes.`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error("MFA email could not be sent.");
    },
  };
}
