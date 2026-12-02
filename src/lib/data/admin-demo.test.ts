import assert from "node:assert/strict";
import test from "node:test";
import { adminExportSchema, adminHoursSchema, changeAdminMemberRole, getAdminDemo, inviteAdminMember } from "./admin-demo";
import { seedShops } from "./shops-seed";

test("admin hours retain shop opening times and reject reversed open-day ranges", () => {
  const { hours } = getAdminDemo(seedShops.find(shop => shop.id === "shop-butter-rye")!);
  assert.equal(hours.days[0].closed, true);
  assert.equal(hours.days[1].opens, "07:00");
  assert.equal(hours.days[1].closes, "14:00");
  assert.equal(adminHoursSchema.safeParse({ ...hours, days: hours.days.map(day => day.day === "tue" ? { ...day, closes: "06:00" } : day) }).success, false);
  assert.equal(adminHoursSchema.safeParse({ ...hours, days: hours.days.map(day => day.day === "mon" ? { ...day, opens: "18:00", closes: "06:00" } : day) }).success, true);
});

test("sample team edits preserve the owner and prevent duplicate or owner invites", () => {
  const { members } = getAdminDemo(seedShops[0]);
  const invited = inviteAdminMember(members, "  NEW@EXAMPLE.COM ", "staff");
  assert.equal(invited.at(-1)?.email, "new@example.com");
  assert.equal(members.length, 3);
  assert.throws(() => inviteAdminMember(invited, "NEW@example.com", "manager"));
  assert.throws(() => inviteAdminMember(members, "new@example.com", "owner"));
  assert.throws(() => changeAdminMemberRole(members, "owner", "staff"));
  assert.equal(changeAdminMemberRole(members, "manager", "staff")[1].role, "staff");
  assert.equal(members[1].role, "manager");
});

test("closing a day accepts cleared disabled times, but reopening requires both times", () => {
  const { hours } = getAdminDemo(seedShops[0]);
  const closed = { ...hours, days: hours.days.map(day => day.day === "tue" ? { ...day, closed: true, opens: "", closes: "" } : day) };
  assert.equal(adminHoursSchema.safeParse(closed).success, true);
  const reopened = { ...closed, days: closed.days.map(day => day.day === "tue" ? { ...day, closed: false } : day) };
  assert.equal(adminHoursSchema.safeParse(reopened).success, false);
});

test("exports include valid demo edits but reject invalid profile and reversed hours drafts", () => {
  const shop = seedShops.find(shop => shop.id === "shop-butter-rye")!;
  const fixture = getAdminDemo(shop);
  const settings = { demo: true as const, shopId: shop.id, ...fixture, notifications: { orders: true, stock: true, weekly: false, sms: false } };
  const edited = { ...settings, profile: { ...settings.profile, name: "Edited demo shop" } };
  assert.equal(adminExportSchema.parse(edited).profile.name, "Edited demo shop");
  assert.equal(adminExportSchema.safeParse({ ...edited, profile: { ...edited.profile, email: "invalid" } }).success, false);
  const rejectedHours = { ...settings.hours, days: settings.hours.days.map(day => day.day === "tue" ? { ...day, closes: "02:00" } : day) };
  assert.equal(adminExportSchema.safeParse({ ...edited, hours: rejectedHours }).success, false);
  const correctedHours = { ...rejectedHours, days: rejectedHours.days.map(day => day.day === "tue" ? { ...day, closes: "15:00" } : day) };
  assert.equal(adminExportSchema.parse({ ...edited, hours: correctedHours }).hours.days[1].closes, "15:00");
});
