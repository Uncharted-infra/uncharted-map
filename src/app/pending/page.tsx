import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { OwnerSignInScreen } from "@/components/auth/owner-sign-in-screen";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Shop approval — Uncharted" };

export default function PendingPage() {
  return (
    <OwnerSignInScreen step={2} title="Waiting for shop approval" description="We review signups before opening access to the owner dashboard. Once your shop is approved, sign in with the Google account that matches your signup email.">
      <Link href="/login" className={buttonVariants({ className: "w-full justify-between font-bold" })}>
        Back to sign in <ArrowRight aria-hidden="true" />
      </Link>
    </OwnerSignInScreen>
  );
}
