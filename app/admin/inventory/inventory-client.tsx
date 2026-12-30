"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adjustStock } from "@/app/actions/products";
import { useLabels } from "@/app/i18n-provider";
import { stockState } from "@/lib/inventory";
import { formatPeso, toCents } from "@/lib/money";
import type { Category, Product } from "@/lib/types";
import {
  IconAlert,
  IconCheckCircle,
  IconMinus,
  IconPencil,
  IconPlus,
  IconSearch,
  IconX,
} from "../../icons";

type Notice = { ok: boolean; text: string };
type Filter = "all" | "low" | "out" | "untracked";

const STEP_BUTTON =
  "flex h-12 min-w-12 items-center justify-center rounded-xl border-2 border-line bg-paper px-2 text-base font-bold text-ink active:scale-95 disabled:opacity-40";

export default function InventoryClient({
  categories,
  products,
}: {
  categories: Category[];
  products: Product[];
}) {
  const router = useRouter();
  const L = useLabels();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [, startTransition] = useTransition();

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const summary = useMemo(() => {
    let units = 0;
    let low = 0;
    let out = 0;
    for (const p of products) {
      const state = stockState(p.stock);
      if (state === "untracked") continue;
      units += p.stock ?? 0;
      if (state === "low") low += 1;
      if (state === "out") out += 1;
    }
    return { units, low, out };
  }, [products]);

  const counts = useMemo(() => {
    let low = 0;
    let out = 0;
    let untracked = 0;
    for (const p of products) {
      const state = stockState(p.stock);
      if (state === "low") low += 1;
      else if (state === "out") out += 1;
      else if (state === "untracked") untracked += 1;
    }
    return { low, out, untracked };
  }, [products]);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      products.filter((p) => {
        const state = stockState(p.stock);
        if (filter !== "all" && state !== filter) return false;
        if (!q) return true;
        const cat = p.category_id ? catById.get(p.category_id) : undefined;
        return (
          p.name.toLowerCase().includes(q) ||
          (cat?.name ?? "").toLowerCase().includes(q)
        );
      }),
    [products, filter, q, catById],
  );

  const chips: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: L.invAll, count: products.length },
    { key: "low", label: L.invLow, count: counts.low },
    { key: "out", label: L.invOut, count: counts.out },
    { key: "untracked", label: L.invUntracked, count: counts.untracked },
  ];

  async function adjust(id: string, delta: number) {
    if (busyId) return;
    setBusyId(id);
    setNotice(null);
    const res = await adjustStock(id, delta);
    setBusyId(null);
    if (!res.ok) {
      setNotice({ ok: false, text: res.message });
      return;
    }
    setNotice({ ok: true, text: L.stockAdjusted });
    startTransition(() => router.refresh());
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
          {L.inventory}
        </h2>
        <Link
          href="/admin/edit"
          className="flex h-12 items-center gap-1.5 rounded-2xl border-2 border-line bg-card px-4 text-base font-bold text-ink-soft active:scale-95"
        >
          <IconPencil className="h-4 w-4" />
          {L.editMode}
        </Link>
      </div>

      {notice && (
        <p
          className={`mt-3 flex items-center gap-2 rounded-2xl border-2 p-3 text-lg font-semibold ${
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

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-3xl bg-leaf p-5 text-paper shadow-sm">
          <p className="text-sm font-bold tracking-[0.16em] text-paper/75 uppercase">
            {L.invUnits}
          </p>
          <p className="tnum font-display mt-1 text-4xl font-semibold">
            {summary.units}
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-card p-5">
          <p className="text-sm font-bold tracking-[0.16em] text-ink-faint uppercase">
            {L.invLow}
          </p>
          <p
            className={`tnum font-display mt-1 text-4xl font-semibold ${
              summary.low > 0 ? "text-ochre" : "text-ink"
            }`}
          >
            {summary.low}
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-card p-5">
          <p className="text-sm font-bold tracking-[0.16em] text-ink-faint uppercase">
            {L.invOut}
          </p>
          <p
            className={`tnum font-display mt-1 text-4xl font-semibold ${
              summary.out > 0 ? "text-brick" : "text-ink"
            }`}
          >
            {summary.out}
          </p>
        </div>
      </div>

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
          const active = filter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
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
          {L.invEmpty}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {filtered.map((p) => {
            const cat = p.category_id ? catById.get(p.category_id) : undefined;
            const state = stockState(p.stock);
            const busy = busyId === p.id;
            return (
              <li
                key={p.id}
                className="rounded-2xl border border-line bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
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
                      {state === "out" && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="rounded-full bg-brick-soft px-2.5 py-0.5 text-sm font-bold text-brick">
                            {L.noStock}
                          </span>
                        </>
                      )}
                      {state === "low" && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="rounded-full bg-ochre-soft px-2.5 py-0.5 text-sm font-bold text-ochre">
                            {L.lowStock}
                          </span>
                        </>
                      )}
                      {!p.active && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="rounded-full bg-brick-soft px-2.5 py-0.5 text-sm font-bold text-brick">
                            {L.inactive}
                          </span>
                        </>
                      )}
                    </p>
                    {state === "untracked" && (
                      <p className="mt-1 text-base font-medium text-ink-faint">
                        {L.invTrackedHint}
                      </p>
                    )}
                  </div>
                  {state === "untracked" ? (
                    <span className="shrink-0 rounded-full border border-line bg-paper px-3 py-1 text-base font-bold text-ink-faint">
                      {L.stockOff}
                    </span>
                  ) : (
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <p
                        className={`tnum font-display text-4xl leading-none font-semibold ${
                          state === "out"
                            ? "text-brick"
                            : state === "low"
                              ? "text-ochre"
                              : "text-ink"
                        }`}
                      >
                        {p.stock}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`${L.stock} −1 ${p.name}`}
                          onClick={() => adjust(p.id, -1)}
                          disabled={busy || (p.stock ?? 0) <= 0}
                          className={STEP_BUTTON}
                        >
                          <IconMinus className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${L.stock} +1 ${p.name}`}
                          onClick={() => adjust(p.id, 1)}
                          disabled={busy}
                          className="flex h-12 w-12 items-center justify-center rounded-xl bg-leaf text-paper active:scale-95 disabled:opacity-40"
                        >
                          <IconPlus className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${L.stock} +10 ${p.name}`}
                          onClick={() => adjust(p.id, 10)}
                          disabled={busy}
                          className="tnum flex h-12 items-center justify-center rounded-xl border-2 border-leaf/40 bg-leaf-soft px-3 text-base font-bold text-leaf-deep active:scale-95 disabled:opacity-40"
                        >
                          +10
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
