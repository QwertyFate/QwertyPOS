import { getLabels } from "./i18n";
import type { ActionError } from "./types";

/** Maps thrown errors from server actions into user-facing results. */
export async function mapActionError(
  tag: string,
  e: unknown,
): Promise<ActionError> {
  const L = await getLabels();
  if (e instanceof Error && e.message === "UNAUTHORIZED") {
    return { ok: false, error: "UNAUTHORIZED", message: L.errUnauthorized };
  }
  if (e instanceof Error && e.message === "UNAUTHORIZED_STAFF") {
    return {
      ok: false,
      error: "UNAUTHORIZED_STAFF",
      message: L.errStaffPinRequired,
    };
  }
  console.error(tag, e);
  return { ok: false, error: "UNKNOWN", message: L.errGeneric };
}

/** Strips everything that is not a digit (PIN inputs). */
export function normalizePin(value: unknown): string {
  return String(value ?? "").replace(/\D/g, "");
}
