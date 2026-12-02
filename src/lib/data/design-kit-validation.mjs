import { z } from "zod";

// Unquoted dot-atom mailboxes and dotted DNS labels (including punycode).
// https://www.rfc-editor.org/rfc/rfc5322#section-3.2.3
// SMTP size limits: https://www.rfc-editor.org/rfc/rfc5321#section-4.5.3.1
const mailboxAtom = /^[a-z\d!#$%&'*+/=?^_`{|}~-]+$/i;
const dnsLabel = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i;
const workEmailSchema = z.string().trim().max(254).refine(email => {
  const parts = email.split("@");
  if (parts.length !== 2 || /\s/.test(email)) return false;
  const [local, domain] = parts;
  const labels = domain.split(".");
  return local.length <= 64 && local.split(".").every(atom => mailboxAtom.test(atom))
    && labels.length >= 2 && labels.every(label => dnsLabel.test(label));
});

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
