import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { db } from "./supabase/server";

/**
 * Auto-bootstrap for an empty Supabase project.
 *
 * PostgREST (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) can only read and write
 * rows — it cannot run DDL. So when the tables are missing we connect to
 * Postgres directly with SUPABASE_DB_URL and replay supabase/migrations/*.sql.
 * Every statement in those files is idempotent, so replaying them is safe.
 *
 * The migrations are also replayed when the probe answers "permission denied"
 * (42501): the tables exist, but the service_role key was never granted access
 * — which happens when the tables were created over a direct connection rather
 * than in the SQL editor. Replaying the file is idempotent and repairs the
 * grants.
 *
 * Finally the probe checks for columns added after the first release (today
 * `products.stock` and `products.cost`); a project bootstrapped by an older
 * version gets upgraded the same way.
 *
 * The check is memoized per server process and only ever replays migrations
 * after the probe reports a missing table, missing privileges or an outdated
 * column. The demo mock already has the tables, so probing succeeds there and
 * none of this kicks in.
 */

export type SchemaStatus = "ok" | "created";

/** Arbitrary fixed key so two cold instances can't replay migrations at once. */
const LOCK_KEY = "8223410001";
const VERIFY_ATTEMPTS = 4;
const VERIFY_DELAY_MS = 300;

const MISSING_SCHEMA_HINT =
  "Set SUPABASE_DB_URL (Supabase → Connect → Session pooler) so QwertyPOS can create its tables automatically, or run supabase/migrations/0001_init.sql in the SQL editor.";

const PERMISSION_HINT =
  "The tables exist but SUPABASE_SERVICE_ROLE_KEY cannot read them. Set SUPABASE_DB_URL (Supabase → Connect → Session pooler) so QwertyPOS can grant access automatically, or run supabase/migrations/0001_init.sql in the SQL editor as the table owner. Check that the key is the service_role key, not the anon key.";

let ready: Promise<SchemaStatus> | null = null;

/**
 * Resolves to "ok" when the schema already existed and "created" when this call
 * built (or repaired) it. Rejects when the schema is missing/unreadable and
 * cannot be fixed; the next call retries.
 */
export function ensureSchema(): Promise<SchemaStatus> {
  if (!ready) {
    ready = run().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function run(): Promise<SchemaStatus> {
  const probe = await probeSchema();
  if (probe.ok) return "ok";
  if (!probe.missingTable && !probe.permissionDenied && !probe.outdated) {
    throw new Error(probe.message);
  }

  const connectionString = process.env.SUPABASE_DB_URL;
  if (!connectionString) {
    if (probe.missingTable) {
      throw new Error(`Database schema is missing. ${MISSING_SCHEMA_HINT}`);
    }
    if (probe.permissionDenied) throw new Error(PERMISSION_HINT);
    throw new Error(
      `Database schema is outdated (products.stock or products.cost is missing). ${MISSING_SCHEMA_HINT}`,
    );
  }

  await applyMigrations(connectionString);
  await verify();
  return "created";
}

type Probe =
  | { ok: true }
  | {
      ok: false;
      missingTable: boolean;
      permissionDenied: boolean;
      outdated: boolean;
      message: string;
    };

async function probeSchema(): Promise<Probe> {
  const settings = await db().from("settings").select("key").limit(1);
  if (settings.error) return classify(settings.error);

  // Inventory added products.stock and the Monitor added products.cost. A
  // project bootstrapped by an earlier version has the tables but not those
  // columns, so replay the migrations.
  const products = await db().from("products").select("id, stock, cost").limit(1);
  if (products.error) return classify(products.error);

  return { ok: true };
}

function classify(error: { code?: string; message?: string }): Probe {
  const message = error.message ?? "";
  return {
    ok: false,
    missingTable: isMissingTable(error.code, message),
    permissionDenied: isPermissionDenied(error.code, message),
    outdated: isMissingColumn(error.code, message),
    message,
  };
}

/** True when PostgREST / Postgres is telling us the settings table isn't there. */
export function isMissingTable(code: string | undefined, message: string): boolean {
  if (code === "42P01" || code === "PGRST205") return true;
  const msg = (message ?? "").toLowerCase();
  return (
    msg.includes("could not find the table") ||
    msg.includes("in the schema cache") ||
    msg.includes('relation "public.settings" does not exist') ||
    msg.includes('relation "settings" does not exist')
  );
}

/** True when the table exists but the API role may not touch it (grants missing). */
export function isPermissionDenied(code: string | undefined, message: string): boolean {
  if (code === "42501") return true;
  return /permission denied/i.test(message ?? "");
}

/** True when a column this version of the app needs is not in the table yet. */
export function isMissingColumn(code: string | undefined, message: string): boolean {
  if (code === "42703" || code === "PGRST204") return true;
  const msg = (message ?? "").toLowerCase();
  return (
    msg.includes("column products.stock does not exist") ||
    msg.includes("could not find the 'stock' column") ||
    msg.includes("column products.cost does not exist") ||
    msg.includes("could not find the 'cost' column") ||
    msg.includes("column sale_items.unit_cost does not exist") ||
    msg.includes("could not find the 'unit_cost' column")
  );
}

async function verify(): Promise<void> {
  let last = "settings table not visible yet";
  let denied = false;
  for (let attempt = 0; attempt < VERIFY_ATTEMPTS; attempt += 1) {
    const probe = await probeSchema();
    if (probe.ok) return;
    last = probe.message;
    denied = probe.permissionDenied;
    await sleep(VERIFY_DELAY_MS);
  }
  const hint = denied
    ? " Check that SUPABASE_SERVICE_ROLE_KEY is the service_role key (not the anon key) and that SUPABASE_DB_URL connects as the table owner."
    : "";
  throw new Error(`Schema was created but is not readable yet: ${last}.${hint}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const MIGRATION_DIR = path.join(process.cwd(), "supabase", "migrations");

function migrationSql(): string {
  let files: string[];
  try {
    files = fs
      .readdirSync(MIGRATION_DIR)
      .filter((name) => name.endsWith(".sql"))
      .sort();
  } catch {
    throw new Error(
      `Cannot read migrations from ${MIGRATION_DIR}. ${MISSING_SCHEMA_HINT}`,
    );
  }
  if (files.length === 0) {
    throw new Error(`No .sql migrations found in ${MIGRATION_DIR}.`);
  }
  return files
    .map((name) => fs.readFileSync(path.join(MIGRATION_DIR, name), "utf8"))
    .join("\n\n");
}

type SslOption = boolean | { rejectUnauthorized: false } | undefined;

/**
 * Supabase's connection pooler serves its own certificate chain, which Node
 * rejects with "self-signed certificate in certificate chain". Use libpq's
 * `sslmode=require` semantics by default: the connection is encrypted but the
 * chain is not verified. An explicit `sslmode=verify-ca` / `verify-full` in
 * SUPABASE_DB_URL is passed through untouched so full verification is opt-in.
 */
function sslOption(connectionString: string): SslOption {
  const mode = /[?&]sslmode=([a-z-]+)/i.exec(connectionString)?.[1].toLowerCase();
  if (!mode) return { rejectUnauthorized: false };
  if (mode === "disable") return false;
  if (mode === "no-verify" || mode === "prefer" || mode === "require") {
    return { rejectUnauthorized: false };
  }
  return undefined; // verify-ca / verify-full — parsed from the URL by pg
}

async function applyMigrations(connectionString: string): Promise<void> {
  const sql = migrationSql();
  const client = new Client({
    connectionString,
    ssl: sslOption(connectionString),
    connectionTimeoutMillis: 15_000,
  });

  try {
    await client.connect();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const hint = /certificate/i.test(message)
      ? " (Remove any sslmode=verify-… from SUPABASE_DB_URL, or copy the Session pooler string from Supabase → Connect.)"
      : "";
    throw new Error(`Cannot connect to SUPABASE_DB_URL: ${message}${hint}`);
  }

  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock($1::bigint)", [LOCK_KEY]);
    await client.query(sql);
    await client.query("notify pgrst, 'reload schema'");
    await client.query("commit");
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    throw new Error(
      `Could not create the database schema: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}
