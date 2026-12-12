"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Alert, Button, Field } from "@/components/shared-kit/controls";
import { previewVerificationError, verificationNotice, type VerificationError, type VerificationPreview } from "@/lib/auth/owner-mfa-screen";

const failure = z.object({
  ok: z.literal(false),
  code: z.string(),
  attemptsLeft: z.number().int().positive().optional(),
  retryAfterSeconds: z.number().int().positive().optional(),
});
const emailState = {
  ok: z.literal(true),
  maskedEmail: z.string(),
  resendInSeconds: z.number().int().nonnegative(),
};
const statusResponse = z.union([z.object({ ...emailState, verified: z.boolean() }), failure]);
const challengeResponse = z.union([z.object(emailState), failure]);
const verifyResponse = z.union([z.object({ ok: z.literal(true) }), failure]);
const sampleCode = "123456";

async function requestMfa(path: "status" | "challenge" | "verify", body?: object, signal?: AbortSignal) {
  const response = await fetch(`/api/auth/mfa/${path}`, {
    cache: "no-store",
    signal,
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  return response.json() as Promise<unknown>;
}

export function VerifyEmailForm({ next, preview }: { next: string; preview?: VerificationPreview }) {
  const router = useRouter();
  const [loading, setLoading] = useState(!preview);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [enteringCode, setEnteringCode] = useState(preview === "wrong");
  const [error, setError] = useState(() => previewVerificationError(preview));
  const [maskedEmail, setMaskedEmail] = useState(preview ? "o***@example.com" : "");
  const [sent, setSent] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [previewAttemptsLeft, setPreviewAttemptsLeft] = useState(preview === "wrong" ? 4 : 5);

  const notice = error ? verificationNotice(error) : null;
  const needsNewCode = notice?.needsNewCode || false;
  const login = `/login?${new URLSearchParams({ next })}`;

  function setCooldown(seconds: number) {
    setResendAt(Date.now() + seconds * 1000);
    setRemaining(seconds);
  }

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    requestMfa("status", undefined, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      const result = statusResponse.parse(data);
      if (result.ok) {
        if (result.verified) return router.replace(next);
        setMaskedEmail(result.maskedEmail);
        setCooldown(result.resendInSeconds);
      } else if (result.code === "UNAUTHENTICATED") {
        return router.replace(login);
      } else if (result.code === "SHOP_NOT_PROVISIONED") {
        return router.replace("/pending");
      } else {
        setError(result);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setError({ code: "AUTH_UNAVAILABLE" });
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [login, next, preview, router]);

  useEffect(() => {
    if (remaining === 0) return;
    const timer = window.setTimeout(() => setRemaining(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000))), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining, resendAt]);

  function handleError(result: VerificationError) {
    if (result.code === "UNAUTHENTICATED") return router.replace(login);
    if (result.code === "SHOP_NOT_PROVISIONED") return router.replace("/pending");
    if (result.retryAfterSeconds) setCooldown(result.retryAfterSeconds);
    if (verificationNotice(result).needsNewCode) {
      setEnteringCode(false);
      setSent(false);
    }
    setError(result);
  }

  async function sendCode() {
    if (loading || busy || remaining !== 0) return;
    setBusy(true);
    try {
      const result = preview
        ? { ok: true as const, maskedEmail, resendInSeconds: 0 }
        : challengeResponse.parse(await requestMfa("challenge", {}));
      if (!result.ok) return handleError(result);

      setError(null);
      setCode("");
      setMaskedEmail(result.maskedEmail);
      setCooldown(result.resendInSeconds);
      setSent(true);
      setEnteringCode(true);
      if (preview) setPreviewAttemptsLeft(5);
    } catch {
      setError({ code: "AUTH_UNAVAILABLE" });
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || busy || !/^[0-9]{6}$/.test(code)) return;
    setBusy(true);
    try {
      if (preview) {
        if (code !== sampleCode) {
          const attemptsLeft = previewAttemptsLeft - 1;
          setPreviewAttemptsLeft(attemptsLeft);
          return handleError(attemptsLeft > 0 ? { code: "CODE_INVALID", attemptsLeft } : { code: "TOO_MANY_ATTEMPTS" });
        }
      } else {
        const result = verifyResponse.parse(await requestMfa("verify", { code }));
        if (!result.ok) return handleError(result);
      }
      window.location.replace(next);
    } catch {
      setError({ code: "AUTH_UNAVAILABLE" });
    } finally {
      setBusy(false);
    }
  }

  const sendLabel = remaining > 0
    ? `Send again in ${remaining >= 60 ? `${Math.ceil(remaining / 60)} min` : `${remaining}s`}`
    : enteringCode || needsNewCode ? "Send a new code" : "Send a code";
  const sendDisabled = loading || busy || remaining > 0;

  return (
    <div className="grid gap-4" aria-busy={loading || busy}>
      {preview && <p className="font-mono text-xs font-bold">Local preview · sample code {sampleCode}</p>}
      {notice && <Alert title={notice.title} tone="attention" urgent>{notice.message}</Alert>}
      {enteringCode ? (
        <form className="grid gap-3" onSubmit={verifyCode}>
          {sent && <p role="status" className="text-sm font-bold">Code sent to {maskedEmail}. It expires in 10 minutes.</p>}
          <Field
            label="Verification code"
            help={maskedEmail ? `Enter the code sent to ${maskedEmail}.` : "Enter all six digits."}
            error={error?.code === "CODE_INVALID" ? "Enter a different code from your email." : undefined}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, ""))}
            readOnly={busy}
            className="font-mono tracking-widest"
          />
          <Button type="submit" className="w-full font-bold" disabled={loading || busy || code.length !== 6}>
            Verify and continue
          </Button>
          <Button type="button" variant="neutral" disabled={sendDisabled} onClick={sendCode}>
            {sendLabel}
          </Button>
        </form>
      ) : (
        <>
          {maskedEmail && <p className="text-sm">We’ll send your code to <strong>{maskedEmail}</strong>.</p>}
          <Button type="button" className="w-full font-bold" disabled={sendDisabled} onClick={sendCode}>
            {sendLabel}
          </Button>
          {!needsNewCode && (
            <Button type="button" variant="neutral" disabled={loading || busy} onClick={() => setEnteringCode(true)}>
              I already have a code
            </Button>
          )}
        </>
      )}
    </div>
  );
}
