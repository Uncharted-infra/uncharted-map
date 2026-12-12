import Link from "next/link";
import { OwnerSignInScreen } from "@/components/auth/owner-sign-in-screen";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";
import { getVerificationPreview } from "@/lib/auth/owner-mfa-screen";
import { ownerSignInDestination } from "@/lib/auth/owner-sign-in";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const metadata = { title: "Verify email — Uncharted" };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; preview?: string | string[] }>;
}) {
  const { next, preview: state } = await searchParams;
  const preview = getVerificationPreview(process.env.NODE_ENV === "development" && !hasSupabaseEnv(), state);

  return (
    <OwnerSignInScreen step={3} title="Verify your email" description="Enter a six-digit email code to finish signing in to your owner dashboard.">
      <VerifyEmailForm key={preview ?? "live"} next={ownerSignInDestination(next)} preview={preview} />
      <div className="border-t-2 border-border pt-2">
        {preview ? (
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-base text-sm font-bold underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-border focus-visible:outline-none">Back to sign in</Link>
        ) : (
          <form action="/auth/signout" method="post">
            <button type="submit" className="min-h-11 rounded-base text-sm font-bold underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-border focus-visible:outline-none">Sign out</button>
          </form>
        )}
      </div>
    </OwnerSignInScreen>
  );
}
