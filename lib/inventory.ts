import { L, type Labels } from "./labels";

/**
 * Inventory helpers shared by the POS, the admin pages and the server actions.
 *
 * A product's `stock` is a number when it is tracked, and `null` when stock is
 * not tracked (the item can be sold without a limit, "Wala'y limit").
 */

/** Tracked stock at or below this is flagged as "Hapit na" (running low). */
export const LOW_STOCK_THRESHOLD = 5;

export type StockState = "untracked" | "ok" | "low" | "out";

export function stockState(
  stock: number | null | undefined,
  low: number = LOW_STOCK_THRESHOLD,
): StockState {
  if (stock === null || stock === undefined) return "untracked";
  if (stock <= 0) return "out";
  if (stock <= low) return "low";
  return "ok";
}

/** Short text for a stock value, e.g. for audit summaries or badges. */
export function stockText(
  stock: number | null | undefined,
  labels: Labels = L,
): string {
  if (stock === null || stock === undefined) return labels.stockOff;
  return String(stock);
}
