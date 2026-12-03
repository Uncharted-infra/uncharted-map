import { z } from "zod";
import type { Shop } from "./types";

export const adminProfileSchema = z.object({
  name: z.string().trim().min(1, "Enter a shop name.").max(80),
  email: z.string().trim().email("Enter a valid contact email."),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,24}$/, "Enter a valid phone number."),
  address: z.string().trim().min(1, "Enter a street address.").max(120),
  city: z.string().trim().min(1, "Enter a city.").max(80),
  state: z.string().trim().min(1, "Enter a region.").max(80),
  story: z.string().trim().max(600),
});

const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid time.");
export const adminHoursSchema = z.object({
  timezone: z.enum(["America/New_York", "America/Chicago", "America/Los_Angeles", "Europe/London", "Asia/Kolkata"]),
  preparationMinutes: z.number().int().min(5).max(120),
  days: z.array(z.object({ day: z.enum(days), closed: z.boolean(), opens: time.or(z.literal("")), closes: time.or(z.literal("")) })).length(7),
}).superRefine((hours, context) => {
  if (new Set(hours.days.map(day => day.day)).size !== 7) context.addIssue({ code: "custom", path: ["days"], message: "Include each day once." });
  hours.days.forEach((day, index) => {
    if (day.closed) return;
    for (const key of ["opens", "closes"] as const) {
      if (!day[key]) context.addIssue({ code: "custom", path: ["days", index, key], message: "Enter opening and closing times for open days." });
    }
    if (day.opens && day.closes && day.closes <= day.opens) context.addIssue({ code: "custom", path: ["days", index, "closes"], message: "Closing time must follow opening time. Split overnight hours into separate days." });
  });
});

const memberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  role: z.enum(["owner", "manager", "staff"]),
  status: z.enum(["active", "invited"]),
});
export type AdminMember = z.infer<typeof memberSchema>;
export type AdminProfile = z.infer<typeof adminProfileSchema>;
export type AdminHours = z.infer<typeof adminHoursSchema>;

export const adminExportSchema = z.object({
  demo: z.literal(true),
  shopId: z.string().min(1),
  profile: adminProfileSchema,
  hours: adminHoursSchema,
  members: z.array(memberSchema),
  notifications: z.object({ orders: z.boolean(), stock: z.boolean(), weekly: z.boolean(), sms: z.boolean() }),
});

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid teammate email."),
  role: z.enum(["manager", "staff"]),
});

export function inviteAdminMember(members: AdminMember[], email: string, role: string): AdminMember[] {
  const invite = inviteSchema.parse({ email, role });
  if (members.some(member => member.email.toLowerCase() === invite.email)) throw new Error("That email already has access or a pending invite.");
  return [...members, memberSchema.parse({ id: `invite-${invite.email}`, name: "Pending invite", ...invite, status: "invited" })];
}

export function changeAdminMemberRole(members: AdminMember[], id: string, role: string): AdminMember[] {
  const parsedRole = inviteSchema.shape.role.parse(role);
  const member = members.find(member => member.id === id);
  if (!member || member.role === "owner") throw new Error("The shop owner cannot be changed here.");
  return members.map(member => member.id === id ? { ...member, role: parsedRole } : member);
}

function clock(value: string | undefined, fallback: string) {
  const match = value?.trim().match(/^(\d{1,2})(?::(\d{2}))?(am|pm)$/i);
  if (!match) return fallback;
  return `${String(Number(match[1]) % 12 + (match[3].toLowerCase() === "pm" ? 12 : 0)).padStart(2, "0")}:${match[2] ?? "00"}`;
}

export function getAdminDemo(shop: Shop) {
  return {
    profile: adminProfileSchema.parse({ ...shop, email: `hello@${shop.slug}.example` }),
    hours: adminHoursSchema.parse({
      timezone: "America/New_York",
      preparationMinutes: 15,
      days: days.map(day => {
        const value = shop.hours[day] ?? "Closed";
        const [opens, closes] = value.split(/[–—-]/);
        return { day, closed: value.toLowerCase() === "closed", opens: clock(opens, "09:00"), closes: clock(closes, "17:00") };
      }),
    }),
    members: z.array(memberSchema).parse([
      { id: "owner", name: "Demo owner", email: `owner@${shop.slug}.example`, role: "owner", status: "active" },
      { id: "manager", name: "Jules Lane", email: "jules@example.com", role: "manager", status: "active" },
      { id: "staff", name: "Sam Reed", email: "sam@example.com", role: "staff", status: "invited" },
    ]),
  };
}
