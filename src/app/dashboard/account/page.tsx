"use client";

import { Alert, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/shared-kit/controls";
import { useRolePreview } from "@/components/dashboard/role-preview";
import { ROLE_LABELS } from "@/lib/data/dashboard-roles";

export default function AccountPage() {
  const { role, setAccess } = useRolePreview();
  return <div className="max-w-2xl space-y-6">
    <Card><CardHeader><CardTitle><h2>Your account</h2></CardTitle></CardHeader><CardContent className="space-y-4"><p>Current preview: <strong>{ROLE_LABELS[role]}</strong></p><p>Each role can reach its own account and sign out without opening shop administration.</p><Alert title="Security preview only" tone="neutral">No password, phone or two-factor setting is changed here. Real account security remains part of the authentication flow.</Alert></CardContent></Card>
    <Card><CardHeader><CardTitle><h2>Preview access changes</h2></CardTitle></CardHeader><CardContent className="space-y-4"><p>Try losing access while this workspace is open. The preview removes the current content and navigation immediately.</p><div className="flex flex-wrap gap-3"><Button variant="neutral" onClick={() => setAccess("expired")}>Preview expired session</Button><Button variant="neutral" onClick={() => setAccess("revoked")}>Preview removed access</Button></div></CardContent></Card>
  </div>;
}
