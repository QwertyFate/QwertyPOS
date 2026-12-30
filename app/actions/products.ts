"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getLabels } from "@/lib/i18n";
import { stockText } from "@/lib/inventory";
import { mapActionError } from "@/lib/action-helpers";
import type { ActionResult, Product } from "@/lib/types";

export type SaveProductInput = {
  id?: string;
  name: string;
  /** Price in pesos. */
  price: number;
  category_id: string | null;
  active: boolean;
  /** On-hand stock. `null` = not tracked (no limit). */
  stock: number | null;
  /** Buy price in pesos ("Puhunan"). `null` = not set (profit stays unknown). */
  cost: number | null;
};

function parseStock(
  value: unknown,
): { ok: true; stock: number | null } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, stock: null };
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000) return { ok: false };
  return { ok: true, stock: n };
}

function parseCost(
  value: unknown,
): { ok: true; cost: number | null } | { ok: false } {
  if (value === null || value === undefined || value === "") {
    return { ok: true, cost: null };
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return { ok: false };
  return { ok: true, cost: Math.round(n * 100) / 100 };
}

/** e.g. 21.5 -> "₱21.50"; null -> "—" (used in audit summaries). */
function costText(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `₱${Number(value).toFixed(2)}`;
}

export async function saveProduct(
  input: SaveProductInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const supabase = await getDb();

    const name = String(input?.name ?? "").trim();
    if (!name) {
      return { ok: false, error: "NAME_REQUIRED", message: L.errNameRequired };
    }

    const priceRaw = Number(input?.price);
    if (!Number.isFinite(priceRaw) || priceRaw < 0) {
      return { ok: false, error: "PRICE_INVALID", message: L.errPriceInvalid };
    }
    const price = Math.round(priceRaw * 100) / 100;
    const active = Boolean(input?.active);

    const parsedStock = parseStock(input?.stock);
    if (!parsedStock.ok) {
      return { ok: false, error: "STOCK_INVALID", message: L.errStockInvalid };
    }
    const stock = parsedStock.stock;

    const parsedCost = parseCost(input?.cost);
    if (!parsedCost.ok) {
      return { ok: false, error: "COST_INVALID", message: L.errCostInvalid };
    }
    const cost = parsedCost.cost;

    let categoryId: string | null = input?.category_id ?? null;
    if (categoryId) {
      const { data: cat } = await supabase
        .from("categories")
        .select("id")
        .eq("id", categoryId)
        .maybeSingle();
      if (!cat) categoryId = null;
    }

    if (input.id) {
      const { data } = await supabase
        .from("products")
        .select("*")
        .eq("id", input.id)
        .maybeSingle();
      const existing = data as Product | null;
      if (!existing) {
        return { ok: false, error: "NOT_FOUND", message: L.errGeneric };
      }

      const { error } = await supabase
        .from("products")
        .update({ name, price, category_id: categoryId, active, stock, cost })
        .eq("id", input.id);
      if (error) throw new Error(error.message);

      const oldPrice = Math.round(Number(existing.price) * 100) / 100;
      const oldStock = existing.stock ?? null;
      const oldCost =
        existing.cost === null || existing.cost === undefined
          ? null
          : Math.round(Number(existing.cost) * 100) / 100;
      const changes: string[] = [];
      if (oldPrice !== price) {
        changes.push(`Presyo ₱${oldPrice.toFixed(2)} → ₱${price.toFixed(2)}`);
      }
      if (oldCost !== cost) {
        changes.push(`Puhunan ${costText(oldCost)} → ${costText(cost)}`);
      }
      if (oldStock !== stock) {
        changes.push(`Stock ${stockText(oldStock, L)} → ${stockText(stock, L)}`);
      }
      await logAudit({
        actor: "Admin",
        action: "product.updated",
        entity: "product",
        entity_id: input.id,
        summary:
          changes.length > 0
            ? `Usab baligya: ${name} — ${changes.join(" · ")}`
            : `Usab baligya: ${name}`,
        details: {
          old: {
            name: existing.name,
            price: oldPrice,
            cost: oldCost,
            category_id: existing.category_id,
            active: existing.active,
            stock: oldStock,
          },
          new: { name, price, cost, category_id: categoryId, active, stock },
        },
      });
      revalidatePath("/", "layout");
      return { ok: true, data: { id: input.id } };
    }

    const { data: created, error } = await supabase
      .from("products")
      .insert({ name, price, category_id: categoryId, active, stock, cost })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const newRow = created as { id: string };
    await logAudit({
      actor: "Admin",
      action: "product.created",
      entity: "product",
      entity_id: newRow.id,
      summary: `Dugang baligya: ${name} — ₱${price.toFixed(2)}`,
      details: {
        id: newRow.id,
        name,
        price,
        cost,
        category_id: categoryId,
        stock,
      },
    });
    revalidatePath("/", "layout");
    return { ok: true, data: { id: newRow.id } };
  } catch (e) {
    return mapActionError("saveProduct", e);
  }
}

/**
 * Restock or correct the stock of a tracked product by `delta` (via the
 * atomic adjust_stock RPC, so a concurrent sale cannot be overwritten).
 */
export async function adjustStock(
  productId: string,
  delta: number,
): Promise<ActionResult<{ stock: number }>> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const change = Math.trunc(Number(delta));
    if (
      !Number.isFinite(change) ||
      change === 0 ||
      Math.abs(change) > 100_000
    ) {
      return { ok: false, error: "BAD_QUANTITY", message: L.errGeneric };
    }

    const supabase = await getDb();
    const { data } = await supabase
      .from("products")
      .select("id, name, stock")
      .eq("id", productId)
      .maybeSingle();
    const product = data as Pick<Product, "id" | "name" | "stock"> | null;
    if (!product) {
      return { ok: false, error: "NOT_FOUND", message: L.errGeneric };
    }

    const { data: result, error } = await supabase.rpc("adjust_stock", {
      p_product_id: productId,
      p_delta: change,
    });

    if (error) {
      const msg = error.message ?? "";
      if (msg.includes("INSUFFICIENT_STOCK")) {
        return {
          ok: false,
          error: "INSUFFICIENT_STOCK",
          message: L.errInsufficientStockFor(product.name),
        };
      }
      if (msg.includes("STOCK_NOT_TRACKED")) {
        return {
          ok: false,
          error: "STOCK_NOT_TRACKED",
          message: L.errStockNotTracked,
        };
      }
      if (msg.includes("PRODUCT_NOT_FOUND")) {
        return { ok: false, error: "NOT_FOUND", message: L.errGeneric };
      }
      if (msg.includes("BAD_QUANTITY")) {
        return { ok: false, error: "BAD_QUANTITY", message: L.errGeneric };
      }
      console.error("adjust_stock error:", error);
      return { ok: false, error: "UNKNOWN", message: L.errGeneric };
    }

    const newStock = Number(result);
    const oldStock = product.stock ?? null;
    await logAudit({
      actor: "Admin",
      action: "stock.adjusted",
      entity: "product",
      entity_id: productId,
      summary: `${change > 0 ? "Dugang stock" : "Kuha stock"}: ${product.name} ${
        change > 0 ? "+" : ""
      }${change} (${stockText(oldStock, L)} → ${stockText(newStock, L)})`,
      details: {
        product_id: productId,
        name: product.name,
        delta: change,
        old: oldStock,
        new: newStock,
      },
    });
    revalidatePath("/", "layout");
    return { ok: true, data: { stock: newStock } };
  } catch (e) {
    return mapActionError("adjustStock", e);
  }
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const supabase = await getDb();

    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    const existing = data as Product | null;
    if (!existing) {
      return { ok: false, error: "NOT_FOUND", message: L.errGeneric };
    }

    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) throw new Error(error.message);

    await logAudit({
      actor: "Admin",
      action: "product.deleted",
      entity: "product",
      entity_id: id,
      summary: `Tangtang baligya: ${existing.name}`,
      details: {
        id,
        name: existing.name,
        price: Number(existing.price),
      },
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return mapActionError("deleteProduct", e);
  }
}
