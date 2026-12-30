import { getDb, schemaStatus } from "@/lib/db";
import { db } from "@/lib/supabase/server";
import { hasMasterPin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const REQUIRED_ENV = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "AUTH_SECRET"];

/**
 * Deployment check — open /api/health after deploying to Vercel.
 *
 * Also bootstraps the schema: on an empty Supabase project the first call
 * creates the tables (when SUPABASE_DB_URL is set), so opening this URL right
 * after deploy warms a brand-new database.
 *
 * Returns { ok: true } when env vars are set and the database answers,
 * otherwise lists what is missing (names only, never values).
 */
export async function GET() {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    return Response.json({ ok: false, missing }, { status: 500 });
  }

  // "enabled" = SUPABASE_DB_URL is present, so a missing schema can be created.
  const bootstrap = process.env.SUPABASE_DB_URL ? "enabled" : "disabled";
  // "enabled" = MASTER_PIN is set, so a forgotten PIN can be replaced.
  const master = hasMasterPin() ? "enabled" : "disabled";

  try {
    await getDb();
    const { error } = await db().from("settings").select("key").limit(1);
    if (error) {
      return Response.json(
        { ok: false, database: "error", detail: error.message, bootstrap, master },
        { status: 500 },
      );
    }
    return Response.json({
      ok: true,
      database: "ok",
      schema: schemaStatus(),
      bootstrap,
      master,
    });
  } catch (e) {
    return Response.json(
      {
        ok: false,
        database: "error",
        detail: e instanceof Error ? e.message : "unknown error",
        bootstrap,
        master,
      },
      { status: 500 },
    );
  }
}
