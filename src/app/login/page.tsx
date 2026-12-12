import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { OwnerSignInScreen } from "@/components/auth/owner-sign-in-screen";
import { Alert } from "@/components/shared-kit/controls";
import { buttonVariants } from "@/components/ui/button";
import { ownerSignInDestination } from "@/lib/auth/owner-sign-in";

export const metadata = { title: "Sign in — Uncharted" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; next?: string | string[] }>;
}) {
  const { error, next } = await searchParams;
  const googleHref = `/auth/google?${new URLSearchParams({ next: ownerSignInDestination(next) })}`;

  return (
    <OwnerSignInScreen step={1} title="Sign in to your shop" description="Use the Google account with the same email address you used to sign up for Uncharted.">
      {(error === "oauth_failed" || error === "email_unverified" || error === "auth") && (
        <Alert title="Couldn’t sign you in" tone="attention" urgent>
          {error === "email_unverified" ? "Verify your email with Google, then try again." : "Try signing in with Google again."}
        </Alert>
      )}
      <div className="grid gap-2">
        <a href={googleHref} className={buttonVariants({ className: "w-full justify-between font-bold" })}>
          Continue with Google <ArrowRight aria-hidden="true" />
        </a>
        <Link href="/signup" className="inline-flex min-h-11 items-center justify-center rounded-base text-sm font-bold underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-border focus-visible:outline-none">
          New to Uncharted? Sign up
        </Link>
      </div>
    </OwnerSignInScreen>
  );
}
