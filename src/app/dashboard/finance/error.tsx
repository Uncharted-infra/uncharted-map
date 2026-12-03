"use client";

import { Alert, Button } from "@/components/shared-kit/controls";

export default function FinanceError({ reset }: { reset: () => void }) {
  return <Alert title="The report could not load" tone="attention"><p>No financial records have been changed.</p><Button variant="neutral" onClick={reset} className="mt-4">Try loading again</Button></Alert>;
}
