import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureSchema, type SchemaStatus } from "./schema";
import { db } from "./supabase/server";

let status: SchemaStatus | "unknown" = "unknown";

/**
 * The Supabase client, after making sure the schema exists.
 *
 * Use this instead of db() everywhere in app code: on a brand-new project the
 * first call creates the tables, indexes, functions and RLS policies from
 * supabase/migrations, then returns the client. On an initialized database it
 * only runs a single cheap probe per server process.
 */
export async function getDb(): Promise<SupabaseClient> {
  status = await ensureSchema();
  return db();
}

/** "created" when this process bootstrapped the schema, else "ok"/"unknown". */
export function schemaStatus(): SchemaStatus | "unknown" {
  return status;
}
