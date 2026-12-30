"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteCategory } from "@/app/actions/categories";
import { deleteProduct } from "@/app/actions/products";
import { useLabels } from "@/app/i18n-provider";
import { stockState } from "@/lib/inventory";
import { formatPeso, toCents } from "@/lib/money";
import type { Category, Product } from "@/lib/types";
import {
  IconAlert,
  IconCheckCircle,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconX,
} from "../../icons";
import CategoryModal from "./category-modal";
import ProductModal from "./product-modal";

type Notice = { ok: boolean; text: string };

type DeleteTarget = {
  kind: "product" | "category";
  id: string;
  name: string;
};

export default function EditClient({
  categories,
  products,
}: {
  categories: Category[];
  products: Product[];
}) {
  const router = useRouter();
  const L = useLabels();

  const [tab, setTab] = useState<"products" | "categories">("products");
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [productModal, setProductModal] = useState<{
    product: Product | null;
  } | null>(null);
  const [categoryModal, setCategoryModal] = useState<{
    category: Category | null;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const counts = useMemo(() => {
    const byCat = new Map<string, number>();
    let uncat = 0;
    for (const p of products) {
      if (p.category_id && catById.has(p.category_id)) {
        byCat.set(p.category_id, (byCat.get(p.category_id) ?? 0) + 1);
      } else {
        uncat += 1;
      }
    }
    return { byCat, uncat };
  }, [products, catById]);

  const q = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const cat = p.category_id ? catById.get(p.category_id) : undefined;
      if (catFilter === "uncat") {
        if (cat) return false;
      } else if (catFilter !== "all") {
        if (p.category_id !== catFilter) return false;
      }
      if (!q) return true;
      const inName = p.name.toLowerCase().includes(q);
      const inCat = (cat?.name ?? "").toLowerCase().includes(q);
      return inName || inCat;
    });
  }, [products, catById, catFilter, q]);

  const chips: { key: string; label: string; count: number }[] = [
    { key: "all", label: L.all, count: products.length },
    ...categories.map((c) => ({
      key: c.id,
      label: c.name,
      count: counts.byCat.get(c.id) ?? 0,
    })),
  ];
  if (counts.uncat > 0) {
    chips.push({ key: "uncat", label: L.uncategorized, count: counts.uncat });
  }

  function saved() {
    setProductModal(null);
    setCategoryModal(null);
    setNotice({ ok: true, text: L.saved });
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res =
      deleteTarget.kind === "product"
        ? await deleteProduct(deleteTarget.id)
        : await deleteCategory(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);
    if (!res.ok) {
      setNotice({ ok: false, text: res.message });
      return;
    }
    setNotice({ ok: true, text: L.saved });
    router.refresh();
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab("products")}
          className={`flex h-16 items-center justify-center gap-2 rounded-2xl border-2 text-xl font-bold active:scale-[0.98] sm:text-2xl ${
            tab === "products"
              ? "border-leaf bg-leaf text-paper"
              : "border-line bg-card text-ink-soft"
          }`}
        >
          {L.tabProducts}
          <span
            className={`tnum text-base font-semibold ${
              tab === "products" ? "text-paper/70" : "text-ink-faint"
            }`}
          >
            {products.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`flex h-16 items-center justify-center gap-2 rounded-2xl border-2 text-xl font-bold active:scale-[0.98] sm:text-2xl ${
            tab === "categories"
              ? "border-leaf bg-leaf text-paper"
              : "border-line bg-card text-ink-soft"
          }`}
        >
          {L.tabCategories}
          <span
            className={`tnum text-base font-semibold ${
              tab === "categories" ? "text-paper/70" : "text-ink-faint"
            }`}
          >
            {categories.length}
          </span>
        </button>
      </div>

      {notice && (
        <p
          className={`mt-3 flex items-center gap-2 rounded-2xl border-2 p-4 text-lg font-semibold ${
            notice.ok
              ? "border-leaf/25 bg-leaf-soft text-leaf-deep"
              : "border-brick/25 bg-brick-soft text-brick"
          }`}
        >
          {notice.ok ? (
            <IconCheckCircle className="h-5 w-5 shrink-0" />
          ) : (
            <IconAlert className="h-5 w-5 shrink-0" />
          )}
          {notice.text}
        </p>
      )}

      {tab === "products" ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setProductModal({ product: null })}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-leaf text-2xl font-bold tracking-wide text-paper shadow-sm active:scale-[0.99]"
          >
            <IconPlus className="h-6 w-6" />
            {L.addProduct}
          </button>

          <div className="relative mt-3">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-faint">
              <IconSearch className="h-5 w-5" />
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={L.searchPlaceholder}
              aria-label={L.searchPlaceholder}
              inputMode="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="h-14 w-full rounded-2xl border-2 border-line bg-card pr-12 pl-13 text-lg font-semibold text-ink placeholder:font-medium placeholder:text-ink-faint focus:border-leaf"
            />
            {query !== "" && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={L.clear}
                className="absolute top-1/2 right-2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl border-2 border-line bg-paper text-ink-soft active:scale-95"
              >
                <IconX className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {chips.map((chip) => {
              const active = catFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setCatFilter(chip.key)}
                  className={`flex h-12 shrink-0 items-center gap-1.5 rounded-2xl border-2 px-3.5 text-base font-bold whitespace-nowrap active:scale-95 ${
                    active
                      ? "border-leaf bg-leaf text-paper"
                      : "border-line bg-card text-ink-soft"
                  }`}
                >
                  {chip.label}
                  <span
                    className={`tnum text-sm font-semibold ${
                      active ? "text-paper/70" : "text-ink-faint"
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <p className="font-display mt-6 text-center text-xl font-semibold text-ink-faint">
              {L.noItemsYet}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {filtered.map((p) => {
                const cat = p.category_id
                  ? catById.get(p.category_id)
                  : undefined;
                const stock = stockState(p.stock);
                return (
                  <li
                    key={p.id}
                    className="rounded-2xl border border-line bg-card p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-lg leading-snug font-semibold break-words text-ink">
                          {p.name}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-medium text-ink-faint">
                          <span className="tnum font-semibold text-leaf-deep">
                            {formatPeso(toCents(p.price))}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{cat?.name ?? L.noCategory}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`tnum font-semibold ${
                              stock === "out"
                                ? "text-brick"
                                : stock === "low"
                                  ? "text-ochre"
                                  : stock === "ok"
                                    ? "text-ink-soft"
                                    : "text-ink-faint"
                            }`}
                          >
                            {stock === "untracked"
                              ? L.stockOff
                              : stock === "out"
                                ? `${L.stock}: 0 · ${L.noStock}`
                                : stock === "low"
                                  ? `${L.stock}: ${p.stock} · ${L.lowStock}`
                                  : `${L.stock}: ${p.stock}`}
                          </span>
                          {!p.active && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="rounded-full bg-brick-soft px-2.5 py-0.5 text-sm font-bold text-brick">
                                {L.inactive}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => setProductModal({ product: p })}
                          className="flex h-12 items-center gap-1.5 rounded-xl border-2 border-line bg-paper px-3.5 text-base font-bold text-ink active:scale-95"
                        >
                          <IconPencil className="h-4 w-4" />
                          {L.edit}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "product",
                              id: p.id,
                              name: p.name,
                            })
                          }
                          className="flex h-12 items-center gap-1.5 rounded-xl border border-brick/20 bg-brick-soft px-3.5 text-base font-bold text-brick active:scale-95"
                        >
                          <IconTrash className="h-4 w-4" />
                          {L.delete}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setCategoryModal({ category: null })}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-leaf text-2xl font-bold tracking-wide text-paper shadow-sm active:scale-[0.99]"
          >
            <IconPlus className="h-6 w-6" />
            {L.addCategory}
          </button>

          <ul className="mt-3 space-y-2">
            {categories.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4"
              >
                <div className="min-w-0">
                  <p className="text-lg font-semibold break-words text-ink">
                    {c.name}
                  </p>
                  <p className="tnum mt-0.5 text-base font-medium text-ink-faint">
                    {L.itemsCount(counts.byCat.get(c.id) ?? 0)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryModal({ category: c })}
                    className="flex h-12 items-center gap-1.5 rounded-xl border-2 border-line bg-paper px-3.5 text-base font-bold text-ink active:scale-95"
                  >
                    <IconPencil className="h-4 w-4" />
                    {L.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        kind: "category",
                        id: c.id,
                        name: c.name,
                      })
                    }
                    className="flex h-12 items-center gap-1.5 rounded-xl border border-brick/20 bg-brick-soft px-3.5 text-base font-bold text-brick active:scale-95"
                  >
                    <IconTrash className="h-4 w-4" />
                    {L.delete}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {productModal && (
        <ProductModal
          product={productModal.product}
          categories={categories}
          onClose={() => setProductModal(null)}
          onSaved={saved}
        />
      )}

      {categoryModal && (
        <CategoryModal
          category={categoryModal.category}
          onClose={() => setCategoryModal(null)}
          onSaved={saved}
        />
      )}

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
        >
          <div className="animate-pop max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-card p-5 text-center sm:p-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brick-soft text-brick">
              <IconAlert className="h-7 w-7" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-semibold tracking-tight break-words text-balance text-ink sm:text-3xl">
              {L.confirmDeleteTitle}
            </h2>
            <p className="mt-1 text-xl font-semibold break-words text-balance text-ink">
              {deleteTarget.name}
            </p>
            <p className="mt-1 text-base font-medium break-words text-pretty text-ink-faint">
              {L.confirmDeleteBody}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="h-20 rounded-2xl border-2 border-line bg-paper text-2xl font-bold text-ink-soft active:scale-[0.98] disabled:opacity-50"
              >
                {L.no}
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="h-20 rounded-2xl bg-brick text-2xl font-bold tracking-wide text-paper active:scale-[0.98] disabled:opacity-50"
              >
                {deleting ? L.savingDots : L.yes}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
