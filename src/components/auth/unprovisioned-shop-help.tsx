import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function UnprovisionedShopHelp({ email }: { email?: string | null }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <Card className="w-full max-w-md p-6">
        <div className="flex items-center gap-2">
          <span className="inline-block size-4 border-2 border-border bg-main" aria-hidden="true" />
          <span className="font-display text-lg font-extrabold tracking-tight">Uncharted</span>
        </div>
        <h1 className="mt-6 font-display text-2xl font-extrabold tracking-tight">
          Shop setup pending
        </h1>
        <p className="mt-2 text-sm font-medium text-muted-foreground">
          {email ? (
            <>
              You&apos;re signed in as <span className="font-bold text-foreground">{email}</span>,
              but no pilot shop is linked to this account yet.
            </>
          ) : (
            <>No pilot shop is linked to this account yet.</>
          )}
        </p>
        <p className="mt-3 text-sm font-medium text-muted-foreground">
          Pilot shops are provisioned by the Uncharted team. Confirm the email you signed up with
          so we can link your shop, then refresh this page.
        </p>
        <form action="/auth/signout" method="post" className="mt-6">
          <Button type="submit" variant="neutral" className="w-full">
            Sign out
          </Button>
        </form>
      </Card>
    </main>
  );
}
