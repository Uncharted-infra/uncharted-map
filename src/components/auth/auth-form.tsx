"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeNextPath } from "@/lib/auth/security";

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const safeNext = sanitizeNextPath(next, "/dashboard");

  const sendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next: safeNext }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string }
        | null;

      if (!response.ok || !payload?.ok) {
        setError(payload?.message ?? "Could not send a sign-in link. Please try again.");
      } else {
        setSent(true);
      }
    } catch {
      setError("Network error while sending sign-in link. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token: code, next: safeNext }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; redirectTo?: string; message?: string }
        | null;

      if (!response.ok || !payload?.ok) {
        setError(payload?.message ?? "That code is invalid or expired.");
        return;
      }

      window.location.assign(sanitizeNextPath(payload.redirectTo, safeNext));
    } catch {
      setError("Network error while verifying code. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  if (sent) {
    return (
      <div className="mt-5 space-y-4 rounded-base border-2 border-border bg-secondary-background p-4">
        <div className="text-center">
          <p className="font-display text-lg font-extrabold">Check your email</p>
          <p className="mt-1 text-sm font-medium text-muted-foreground">
            We sent a sign-in link and code to{" "}
            <span className="font-bold text-foreground">{email}</span>.
          </p>
        </div>
        <form onSubmit={verifyCode} className="space-y-3 border-t-2 border-border pt-4">
          <div>
            <Label
              htmlFor="otp-code"
              className="font-mono text-[11px] font-bold uppercase text-muted-foreground"
            >
              Or enter the email code
            </Label>
            <Input
              id="otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              required
              className="mt-1 font-mono tracking-widest"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          {error && <p className="text-sm font-bold text-main">{error}</p>}
          <Button type="submit" className="w-full" disabled={verifying}>
            {verifying ? "Verifying..." : "Verify code"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-5 space-y-4">
      <form onSubmit={sendMagicLink} className="space-y-3">
        <div>
          <Label htmlFor="email" className="font-mono text-[11px] font-bold uppercase text-muted-foreground">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@yourshop.com"
            required
            className="mt-1"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        {error && <p className="text-sm font-bold text-main">{error}</p>}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending
            ? "Sending..."
            : mode === "signup"
              ? "Send sign-up link"
              : "Send sign-in link"}
        </Button>
      </form>
    </div>
  );
}
