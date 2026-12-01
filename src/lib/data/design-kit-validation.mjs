import { z } from "zod";

// HTML email syntax, retaining the gallery's dotted-domain requirement.
// https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/email#basic_validation
const workEmailPattern = /^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)+$/i;
const workEmailSchema = z.string().trim().regex(workEmailPattern);

/** @param {unknown} value */
export function isValidWorkEmail(value) {
  return workEmailSchema.safeParse(value).success;
}

/** @param {unknown} value */
export function getWorkEmailFeedback(value) {
  if (!isValidWorkEmail(value)) {
    return { error: "Enter a valid email, such as owner@example.com.", toast: "" };
  }
  return { error: "", toast: "Demo form accepted. No email was sent." };
}
