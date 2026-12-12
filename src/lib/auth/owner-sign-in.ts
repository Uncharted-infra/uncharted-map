import { sanitizeNextPath } from "./security";

const signInPages = ["/login", "/signup", "/pending", "/verify"];

export function ownerSignInDestination(next: string | string[] | null | undefined) {
  const path = sanitizeNextPath(typeof next === "string" ? next : null);
  const pathname = path.split(/[?#]/, 1)[0].replace(/\/+$/, "");
  return signInPages.includes(pathname) ? "/dashboard" : path;
}
