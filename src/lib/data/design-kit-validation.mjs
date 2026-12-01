import { z } from "zod";

const domainLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const workEmailSchema = z.string().trim().email().refine(email =>
  email.slice(email.lastIndexOf("@") + 1).split(".").every(label => domainLabel.test(label))
);

/** @param {unknown} value */
export function isValidWorkEmail(value) {
  return workEmailSchema.safeParse(value).success;
}
