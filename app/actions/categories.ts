"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getLabels } from "@/lib/i18n";
import { mapActionError } from "@/lib/action-helpers";
import type { ActionResult, Category } from "@/lib/types";

export type SaveCategoryInput = {
  id?: string;
  name: string;
  sort_order?: number;
};

export async function saveCategory(
  input: SaveCategoryInput,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const supabase = await getDb();

    const name = String(input?.name ?? "").trim();
    if (!name) {
      return { ok: false, error: "NAME_REQUIRED", message: L.errNameRequired };
    }

    if (input.id) {
      const { data } = await supabase
        .from("categories")
        .select("*")
        .eq("id", input.id)
        .maybeSingle();
      const existing = data as Category | null;
      if (!existing) {
        return { ok: false, error: "NOT_FOUND", message: L.errGeneric };
      }

      const { error } = await supabase
        .from("categories")
        .update({ name })
        .eq("id", input.id);
      if (error) {
        if (error.code === "23505") {
          return { ok: false, error: "DUPLICATE", message: L.errCategoryExists };
        }
        throw new Error(error.message);
      }

      await logAudit({
        actor: "Admin",
        action: "category.updated",
        entity: "category",
        entity_id: input.id,
        summary: `Usab klase: ${existing.name} → ${name}`,
        details: {
          old: { name: existing.name },
          new: { name },
        },
      });
      revalidatePath("/", "layout");
      return { ok: true, data: { id: input.id } };
    }

    const { data: maxRow } = await supabase
      .from("categories")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const sortOrder =
      input.sort_order !== undefined
        ? Math.trunc(Number(input.sort_order))
        : ((maxRow as { sort_order: number } | null)?.sort_order ?? 0) + 1;

    const { data: created, error } = await supabase
      .from("categories")
      .insert({ name, sort_order: sortOrder })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "DUPLICATE", message: L.errCategoryExists };
      }
      throw new Error(error.message);
    }

    const newRow = created as { id: string };
    await logAudit({
      actor: "Admin",
      action: "category.created",
      entity: "category",
      entity_id: newRow.id,
      summary: `Dugang klase: ${name}`,
      details: { id: newRow.id, name },
    });
    revalidatePath("/", "layout");
    return { ok: true, data: { id: newRow.id } };
  } catch (e) {
    return mapActionError("saveCategory", e);
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const supabase = await getDb();

    const { data } = await supabase
      .from("categories")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    const existing = data as Category | null;
    if (!existing) {
      return { ok: false, error: "NOT_FOUND", message: L.errGeneric };
    }

    const { count } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("category_id", id);
    const itemCount = count ?? 0;
    if (itemCount > 0) {
      return {
        ok: false,
        error: "HAS_ITEMS",
        message: L.errCategoryHasItems(itemCount),
        count: itemCount,
      };
    }

    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) throw new Error(error.message);

    await logAudit({
      actor: "Admin",
      action: "category.deleted",
      entity: "category",
      entity_id: id,
      summary: `Tangtang klase: ${existing.name}`,
      details: { id, name: existing.name },
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return mapActionError("deleteCategory", e);
  }
}
