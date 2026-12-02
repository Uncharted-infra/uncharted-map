"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Download, Settings } from "lucide-react";
import {
  Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Checkbox,
  Dialog, Field, Select, StatusBadge, Switch, Tabs, Textarea,
} from "@/components/shared-kit/controls";
import {
  adminExportSchema, adminHoursSchema, adminProfileSchema, changeAdminMemberRole, getAdminDemo, inviteAdminMember,
  type AdminHours, type AdminProfile,
} from "@/lib/data/admin-demo";
import type { Shop } from "@/lib/data";

const dayNames = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
const roleOptions = [{ value: "manager", label: "Manager" }, { value: "staff", label: "Staff" }];

function Section({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return <Card><CardHeader><CardTitle>{title}</CardTitle><CardDescription>{detail}</CardDescription></CardHeader><CardContent className="grid gap-5">{children}</CardContent></Card>;
}

export function ShopAdminCenter({ shop }: { shop: Shop }) {
  const [fixture] = useState(() => getAdminDemo(shop));
  const [profile, setProfile] = useState(fixture.profile);
  const [hours, setHours] = useState(fixture.hours);
  const [members, setMembers] = useState(fixture.members);
  const [tab, setTab] = useState("profile");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [profileErrors, setProfileErrors] = useState<Partial<Record<keyof AdminProfile, string>>>({});
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("staff");
  const [phone, setPhone] = useState(shop.phone);
  const [phoneSent, setPhoneSent] = useState(false);
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [notifications, setNotifications] = useState({ orders: true, stock: true, weekly: false, sms: false });

  function feedback(value: string) { setError(""); setMessage(value); }
  function failure(value: string) { setMessage(""); setError(value); }
  function editProfile(key: keyof AdminProfile, value: string) {
    setProfile(current => ({ ...current, [key]: value }));
    setProfileErrors(current => ({ ...current, [key]: undefined }));
    setMessage("");
  }
  function saveProfile(event: FormEvent) {
    event.preventDefault();
    const result = adminProfileSchema.safeParse(profile);
    if (!result.success) {
      setProfileErrors(Object.fromEntries(result.error.issues.map(issue => [issue.path[0], issue.message])));
      failure("Check the highlighted profile fields.");
      return;
    }
    setProfile(result.data);
    setProfileErrors({});
    feedback("Profile saved in this preview only.");
  }
  function updateDay(day: AdminHours["days"][number]["day"], patch: Partial<AdminHours["days"][number]>) {
    setHours(current => ({ ...current, days: current.days.map(row => row.day === day ? { ...row, ...patch } : row) }));
    setMessage("");
  }
  function saveHours(event: FormEvent) {
    event.preventDefault();
    const result = adminHoursSchema.safeParse(hours);
    if (!result.success) { failure(result.error.issues.map(issue => issue.message).join(" ")); return; }
    setHours(result.data);
    feedback("Hours and pickup preparation time saved in this preview only.");
  }
  function invite(event: FormEvent) {
    event.preventDefault();
    try {
      setMembers(inviteAdminMember(members, inviteEmail, inviteRole));
      setInviteEmail("");
      feedback("Demo invite added. No email was sent and no access was granted.");
    } catch (cause) { failure(cause instanceof Error && !cause.message.startsWith("[") ? cause.message : "Enter a valid teammate email."); }
  }
  function exportSettings() {
    const result = adminExportSchema.safeParse({ demo: true, shopId: shop.id, profile, hours, members, notifications });
    if (!result.success) {
      failure(`Fix the demo settings before exporting: ${result.error.issues.map(issue => issue.message).join(" ")}`);
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "uncharted-demo-settings.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    feedback("Current demo settings exported. No production shop records were accessed.");
  }

  const profilePanel = <Section title="Your shop, in your words" detail="The contact details customers see. Changes stay in this page preview.">
    <form onSubmit={saveProfile} noValidate className="grid max-w-2xl gap-5">
      <Field label="Shop name" value={profile.name} required maxLength={80} error={profileErrors.name} onChange={event => editProfile("name", event.target.value)} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Contact email" type="email" value={profile.email} required error={profileErrors.email} onChange={event => editProfile("email", event.target.value)} />
        <Field label="Shop phone" type="tel" value={profile.phone} required error={profileErrors.phone} onChange={event => editProfile("phone", event.target.value)} />
      </div>
      <Field label="Street address" value={profile.address} required error={profileErrors.address} onChange={event => editProfile("address", event.target.value)} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="City" value={profile.city} required error={profileErrors.city} onChange={event => editProfile("city", event.target.value)} />
        <Field label="State / region" value={profile.state} required error={profileErrors.state} onChange={event => editProfile("state", event.target.value)} />
      </div>
      <Textarea label="Shop story" value={profile.story} maxLength={600} rows={4} error={profileErrors.story} onChange={event => editProfile("story", event.target.value)} />
      <Button type="submit" className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal">Save demo profile</Button>
    </form>
  </Section>;

  const hoursPanel = <Section title="Open for good things" detail="Shop-local time. Closed days do not accept pickup orders in this specimen.">
    <form onSubmit={saveHours} noValidate className="grid max-w-2xl gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Shop timezone" value={hours.timezone} onChange={event => setHours(current => ({ ...current, timezone: event.target.value as AdminHours["timezone"] }))} options={[
          { value: "America/New_York", label: "Eastern · New York" }, { value: "America/Chicago", label: "Central · Chicago" }, { value: "America/Los_Angeles", label: "Pacific · Los Angeles" }, { value: "Europe/London", label: "London" }, { value: "Asia/Kolkata", label: "India · Kolkata" },
        ]} />
        <Field label="Pickup preparation (minutes)" type="number" min={5} max={120} step={1} value={hours.preparationMinutes} onChange={event => setHours(current => ({ ...current, preparationMinutes: event.target.value === "" ? 0 : Number(event.target.value) }))} help="From 5 to 120 minutes." />
      </div>
      <div className="grid divide-y-2 divide-border border-y-2 border-border">
        {hours.days.map(day => <fieldset key={day.day} className="grid gap-3 py-4 sm:grid-cols-[8rem_1fr]">
          <legend className="float-left w-full pt-2 text-sm font-bold">{dayNames[day.day]}</legend>
          <div className="grid gap-3">
            <Checkbox label={`Closed ${dayNames[day.day]}`} checked={day.closed} onChange={event => updateDay(day.day, { closed: event.target.checked })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label={`${dayNames[day.day]} opens`} type="time" disabled={day.closed} value={day.opens} onChange={event => updateDay(day.day, { opens: event.target.value })} />
              <Field label={`${dayNames[day.day]} closes`} type="time" disabled={day.closed} value={day.closes} onChange={event => updateDay(day.day, { closes: event.target.value })} />
            </div>
          </div>
        </fieldset>)}
      </div>
      <Button type="submit" className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal">Save demo hours</Button>
    </form>
  </Section>;

  const teamPanel = <div className="grid gap-6">
    <Section title="Good company" detail="Only owners manage the team. These sample changes do not grant actual access.">
      <ul className="grid divide-y-2 divide-border">
        {members.map(member => <li key={member.id} className="flex min-w-0 flex-wrap items-center justify-between gap-4 py-4 first:pt-0">
          <div className="min-w-0"><p className="font-bold">{member.name}</p><p className="break-all text-sm text-muted-foreground">{member.email}</p><StatusBadge tone={member.status === "invited" ? "attention" : "neutral"}>{member.status === "invited" ? "Invite pending" : "Active"}</StatusBadge></div>
          {member.role === "owner" ? <StatusBadge tone="info">Owner · protected</StatusBadge> : <div className="flex flex-wrap items-end gap-3">
            <Select label={`Role for ${member.email}`} value={member.role} options={roleOptions} onChange={event => {
              setMembers(changeAdminMemberRole(members, member.id, event.target.value));
              feedback("Role changed in the sample team only. Actual permissions are unchanged.");
            }} />
            {member.status === "invited" && <Button variant="neutral" onClick={() => { setMembers(current => current.filter(row => row.id !== member.id)); feedback("Demo invite revoked. No email was sent."); }}>Revoke invite</Button>}
          </div>}
        </li>)}
      </ul>
      <p className="text-sm text-muted-foreground">Managers handle orders, menu and inventory. Staff handle pickup. Neither role can see owner finances, the Shop log, or shop administration.</p>
    </Section>
    <Section title="Make room for a teammate" detail="Preview an email invite. Ownership transfers are not available here.">
      <form onSubmit={invite} noValidate className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Field label="Teammate email" type="email" value={inviteEmail} onChange={event => setInviteEmail(event.target.value)} />
        <Select label="Invite role" value={inviteRole} onChange={event => setInviteRole(event.target.value)} options={roleOptions} />
        <Button type="submit" className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal">Add demo invite</Button>
      </form>
    </Section>
  </div>;

  const paymentsPanel = <Section title="Your sales, your payout account" detail="Pay at pickup comes first. Card payments are a per-shop opt-in.">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">Payment collection</h3><StatusBadge tone="info">Pay at pickup</StatusBadge></div>
    <p className="text-sm">No card details are collected by this preview. Orders are not charges, and a payout is not a bank balance.</p>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-border pt-5"><h3 className="font-bold">Stripe Connect</h3><StatusBadge tone="muted">Not connected</StatusBadge></div>
    <p className="text-sm text-muted-foreground">A future Stripe-hosted setup will collect payout details securely. Never enter bank details in a shop setting or chat.</p>
    <div className="[&_button]:max-w-full [&_button]:whitespace-normal"><Dialog triggerLabel="Preview Stripe setup" title="Connect on Stripe, not here" description="Design preview only. No Stripe account is created or connected."><p className="text-sm">The connected experience will show verification requirements, payout destination, schedule and any actions Stripe needs. This preview makes no external request.</p></Dialog></div>
  </Section>;

  const securityPanel = <div className="grid gap-6">
    <Section title="A phone for your shop questions" detail="Your connected number is separate from the public shop phone.">
      <StatusBadge tone={phoneVerified ? "info" : "muted"}>{phoneVerified ? "Verified in demo" : "Not verified"}</StatusBadge>
      <Field label="Connected phone" type="tel" value={phone} onChange={event => { setPhone(event.target.value); setPhoneSent(false); setPhoneVerified(false); setPhoneCode(""); setNotifications(current => ({ ...current, sms: false })); setMessage(""); }} />
      {!phoneVerified && <Button className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal" variant="neutral" onClick={() => {
        if (!adminProfileSchema.shape.phone.safeParse(phone).success) { failure("Enter a valid connected phone number."); return; }
        setPhoneSent(true); setPhoneCode(""); feedback("Use demo code 123456 below. No text message was sent.");
      }}>{phoneSent ? "Resend demo code" : "Preview phone verification"}</Button>}
      {phoneSent && !phoneVerified && <form className="grid gap-4" onSubmit={event => {
        event.preventDefault();
        if (phoneCode !== "123456") { failure("That demo code did not match. Use 123456."); return; }
        setPhoneVerified(true); setPhoneCode(""); feedback("Phone verified in this preview only. Messaging remains disconnected.");
      }}><Field label="Demo phone code" inputMode="numeric" maxLength={6} value={phoneCode} onChange={event => setPhoneCode(event.target.value)} help="For this preview, enter 123456." /><Button type="submit" className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal">Verify demo phone</Button></form>}
    </Section>
    <Section title="A second check at sign in" detail="Two-factor setup specimen. Your real account security is unchanged.">
      <StatusBadge tone={twoFactor ? "info" : "muted"}>{twoFactor ? "Enabled in demo" : "Not enabled"}</StatusBadge>
      <form className="grid gap-4" onSubmit={event => {
        event.preventDefault();
        if (twoFactorCode !== "123456") { failure("Use the demo two-factor code 123456."); return; }
        setTwoFactor(current => !current); setTwoFactorCode(""); feedback(twoFactor ? "Two-factor disabled in this preview only." : "Two-factor enabled in this preview only. No real security setting changed.");
      }}><Field label="Demo two-factor code" inputMode="numeric" maxLength={6} value={twoFactorCode} onChange={event => setTwoFactorCode(event.target.value)} help="Use 123456 to preview confirmation. No authenticator secret is generated." /><Button type="submit" variant="neutral" className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal">{twoFactor ? "Disable demo two-factor" : "Enable demo two-factor"}</Button></form>
    </Section>
  </div>;

  const notificationsPanel = <Section title="Less noise, the right nudge" detail="Preview owner notifications. Nothing is delivered from these controls.">
    <Switch label="Email: new orders and pickup changes" checked={notifications.orders} onCheckedChange={orders => setNotifications(current => ({ ...current, orders }))} />
    <Switch label="Email: low-stock alerts" checked={notifications.stock} onCheckedChange={stock => setNotifications(current => ({ ...current, stock }))} />
    <Switch label="Email: weekly shop summary" checked={notifications.weekly} onCheckedChange={weekly => setNotifications(current => ({ ...current, weekly }))} />
    <Switch label="Text message: pickup alerts" checked={notifications.sms} disabled={!phoneVerified} onCheckedChange={sms => setNotifications(current => ({ ...current, sms }))} />
    {!phoneVerified && <p className="text-sm text-muted-foreground">Verify the demo connected phone under Security to preview text alerts.</p>}
    <Button className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal" onClick={() => feedback("Notification preferences saved in this preview only. Nothing was sent.")}>Save demo preferences</Button>
  </Section>;

  return <div className="grid min-w-0 gap-6">
    <header><p className="mb-2 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest"><Settings size={16} aria-hidden="true" />Owner workspace</p><h1 className="font-display text-3xl font-extrabold sm:text-4xl">Shop admin</h1><p className="mt-2 text-muted-foreground">The people, details and small print behind {shop.name}.</p></header>
    <Alert title="Sample settings, not live configuration" tone="neutral">Edits survive switching tabs here, but reset when you leave or reload. No invites, payments, messages or account changes are sent.</Alert>
    {message && <div role="status"><Alert title="Preview updated" tone="neutral">{message}</Alert></div>}
    {error && <div role="alert"><Alert title="Check that detail" tone="attention">{error}</Alert></div>}
    <Tabs label="Shop administration" value={tab} onValueChange={value => { setTab(value); setError(""); setMessage(""); }} tabs={[
      { value: "profile", label: "Profile", content: profilePanel }, { value: "hours", label: "Hours & pickup", content: hoursPanel },
      { value: "team", label: "Team", content: teamPanel }, { value: "payments", label: "Payments", content: paymentsPanel },
      { value: "security", label: "Security", content: securityPanel }, { value: "notifications", label: "Notifications", content: notificationsPanel },
      { value: "data", label: "Data export", content: <Section title="Take a copy" detail="Download the current demo settings, team and notification preferences as JSON."><p className="text-sm">This is a copy of the sample values on this page, including your edits. It is not a production export, order history, or account deletion request.</p><Button variant="neutral" className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal" onClick={exportSettings}><Download size={16} />Download demo settings</Button></Section> },
    ]} />
  </div>;
}
