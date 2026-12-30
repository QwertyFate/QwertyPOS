"use server";

import { getDb } from "@/lib/db";
import { getLabels } from "@/lib/i18n";
import { requireStaff } from "@/lib/auth";
import { mapActionError } from "@/lib/action-helpers";
import type { ActionError, ActionResult, SaleResult } from "@/lib/types";

export type CompleteSaleInput = {
  items: { product_id: string; quantity: number }[];
  /** Cash tendered, in pesos. */
  cash: number;
};

/**
 * Completes a sale via the atomic create_sale Postgres function.
 * The server recomputes all prices/totals from the products table,
 * so the client can never tamper with prices.
 *
 * When the optional POS PIN is switched on, this also requires the staff
 * session cookie — not just the page gate — so a stale tab cannot sell.
 */
export async function completeSale(
  input: CompleteSaleInput,
): Promise<ActionResult<SaleResult> | ActionError> {
  try {
    await requireStaff();
    const L = await getLabels();
    if (!input || !Array.isArray(input.items) || input.items.length === 0) {
      return { ok: false, error: "EMPTY_CART", message: L.errEmptyCart };
    }

    const items = input.items.map((item) => ({
      product_id: String(item.product_id),
      quantity: Math.trunc(Number(item.quantity)),
    }));

    const cash = Number(input.cash);
    if (!Number.isFinite(cash) || cash < 0) {
      return {
        ok: false,
        error: "INSUFFICIENT_CASH",
        message: L.errInsufficientCash,
      };
    }

    const supabase = await getDb();
    const { data, error } = await supabase.rpc("create_sale", {
      p_items: items,
      p_cash: Math.round(cash * 100) / 100,
    });

    if (error) {
      const msg = error.message ?? "";
      if (msg.includes("EMPTY_CART")) {
        return { ok: false, error: "EMPTY_CART", message: L.errEmptyCart };
      }
      if (msg.includes("INSUFFICIENT_CASH")) {
        return {
          ok: false,
          error: "INSUFFICIENT_CASH",
          message: L.errInsufficientCash,
        };
      }
      if (msg.includes("PRODUCT_NOT_FOUND")) {
        return {
          ok: false,
          error: "PRODUCT_NOT_FOUND",
          message: L.errProductMissing,
        };
      }
      if (msg.includes("INSUFFICIENT_STOCK")) {
        const name = msg.split("INSUFFICIENT_STOCK:")[1]?.trim();
        return {
          ok: false,
          error: "INSUFFICIENT_STOCK",
          message: name
            ? L.errInsufficientStockFor(name)
            : L.errInsufficientStock,
        };
      }
      if (msg.includes("BAD_QUANTITY")) {
        return { ok: false, error: "BAD_QUANTITY", message: L.errGeneric };
      }
      console.error("create_sale error:", error);
      return { ok: false, error: "UNKNOWN", message: L.errGeneric };
    }

    return { ok: true, data: data as SaleResult };
  } catch (e) {
    return mapActionError("completeSale", e);
  }
}
