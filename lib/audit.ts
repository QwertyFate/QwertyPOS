import { getDb } from "./db";

export type AuditActor = "Staff" | "Admin";

export type AuditInput = {
  actor: AuditActor;
  action: string;
  entity?: string;
  entity_id?: string;
  summary: string;
  details?: Record<string, unknown>;
};

/**
 * Writes an entry to audit_logs. Never throws — a failed audit write must
 * not break the main action. (Sales are audited inside the create_sale RPC,
 * atomically with the sale itself.)
 */
export async function logAudit(input: AuditInput): Promise<void> {
  try {
    const supabase = await getDb();
    const { error } = await supabase
      .from("audit_logs")
      .insert({
        actor: input.actor,
        action: input.action,
        entity: input.entity ?? null,
        entity_id: input.entity_id ?? null,
        summary: input.summary,
        details: input.details ?? null,
      });
    if (error) console.error("audit insert failed:", error.message);
  } catch (e) {
    console.error("audit insert exception:", e);
  }
}
