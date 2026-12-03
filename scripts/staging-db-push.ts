import { spawnSync } from "node:child_process";
import { isProductionSupabaseUrl } from "../src/lib/env/supabase-target";

const pushFlags = new Set(["--yes", "--dry-run", "--include-all", "--include-roles", "--include-seed", "--skip-vault"]);
const sslModes = new Set(["disable", "allow", "prefer", "require", "verify-ca", "verify-full"]);

function connection(rawUrl: string, envPassword: string | undefined) {
  let url: URL;
  let decodedUrl: string;
  let password: string;
  try {
    url = new URL(rawUrl);
    decodedUrl = decodeURIComponent(rawUrl);
    password = decodeURIComponent(url.password) || envPassword || "";
    if ((url.protocol !== "postgres:" && url.protocol !== "postgresql:") ||
        !url.hostname || !url.username || !url.pathname.slice(1) || url.hash) throw new Error();
    for (const [name, value] of url.searchParams) {
      if (name === "sslrootcert" && value) continue;
      if (name !== "sslmode" || !sslModes.has(value)) throw new Error();
    }
  } catch {
    throw new Error("STAGING_DB_URL must be a valid PostgreSQL URL with no query options other than sslmode and sslrootcert.");
  }

  if (isProductionSupabaseUrl(decodedUrl)) {
    throw new Error("Refusing to apply staging migrations to production Supabase.");
  }
  if (!password) throw new Error("Supply the staging database password in STAGING_DB_URL or PGPASSWORD.");

  url.password = "";
  return { url: url.href, password };
}

try {
  const args = process.argv.slice(2);
  if (args.some((arg) => !pushFlags.has(arg))) {
    throw new Error("Supported options: --yes, --dry-run, --include-all, --include-roles, --include-seed, --skip-vault.");
  }
  const { STAGING_DB_URL, ...env } = process.env;
  if (!STAGING_DB_URL) throw new Error("Set STAGING_DB_URL to the staging PostgreSQL connection URL.");
  const { url, password } = connection(STAGING_DB_URL, env.PGPASSWORD);
  if (!args.includes("--yes") && !args.includes("--dry-run") &&
      (!process.stdin.isTTY || !process.stdout.isTTY)) {
    throw new Error("Applying migrations without an interactive terminal requires --yes.");
  }
  delete env.PGSERVICE;

  const result = spawnSync("pnpm", ["dlx", "supabase@2.122.1", "db", "push", "--db-url", url, ...args], {
    env: { ...env, PGPASSWORD: password },
    stdio: "inherit",
  });
  if (result.error) throw new Error("Could not start the Supabase CLI via pnpm.");
  process.exitCode = result.status ?? 1;
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
