"use client";

import { useState } from "react";
import { saveProduct } from "@/app/actions/products";
import { useLabels } from "@/app/i18n-provider";
import { formatPeso, toCents } from "@/lib/money";
import type { Category, Product } from "@/lib/types";
import { IconAlert, IconCheck, IconMinus, IconPlus } from "../../icons";

function sanitizePrice(raw: string): string {
  let s = raw.replace(/[^\d.]/g, "");
  const dot = s.indexOf(".");
  if (dot !== -1) {
    s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
    if (s.length - dot - 1 > 2) s = s.slice(0, dot + 3);
  }
  if (/^0\d/.test(s)) s = s.replace(/^0+/, "");
  return s.slice(0, 9);
}

function sanitizeStock(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.replace(/^0+(?=\d)/, "").slice(0, 7);
}

export default function ProductModal({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const L = useLabels();
  const [name, setName] = useState(product?.name ?? "");
  const [priceText, setPriceText] = useState(
    product ? Number(product.price).toFixed(2) : "",
  );
  const [costText, setCostText] = useState(
    product?.cost != null ? Number(product.cost).toFixed(2) : "",
  );
  const [categoryId, setCategoryId] = useState(product?.category_id ?? "");
  const [active, setActive] = useState(product?.active ?? true);
  const [trackStock, setTrackStock] = useState(
    product ? product.stock !== null : false,
  );
  const [stockText, setStockText] = useState(
    product?.stock != null ? String(product.stock) : "0",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cents = toCents(priceText === "" ? 0 : priceText);
  const costCents = costText === "" ? null : toCents(costText);
  const profitPreview =
    costCents !== null && cents > 0
      ? {
          profitCents: cents - costCents,
          pct: Math.round(((cents - costCents) / cents) * 100),
        }
      : null;

  function bump(deltaCents: number) {
    const next = Math.max(0, cents + deltaCents);
    setPriceText((next / 100).toFixed(2));
  }

  function bumpStock(delta: number) {
    const current = stockText === "" ? 0 : Number(stockText);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, Math.min(1_000_000, base + delta));
    setStockText(String(next));
  }

  async function save() {
    setBusy(true);
    setError(null);
    const price = priceText === "" ? NaN : Number(priceText);
    if (!Number.isFinite(price)) {
      setBusy(false);
      setError(L.errPriceInvalid);
      return;
    }
    const stock = trackStock
      ? stockText === ""
        ? 0
        : Number(stockText)
      : null;
    const cost = costText === "" ? null : Number(costText);
    if (cost !== null && !Number.isFinite(cost)) {
      setBusy(false);
      setError(L.errCostInvalid);
      return;
    }
    const res = await saveProduct({
      id: product?.id,
      name,
      price,
      category_id: categoryId === "" ? null : categoryId,
      active,
      stock,
      cost,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onSaved();
  }

  const chipClass = (selected: boolean) =>
    `flex min-h-12 max-w-full items-center gap-1 rounded-2xl border-2 px-4 py-2 text-left text-base leading-snug font-bold break-words active:scale-95 ${
      selected
        ? "border-leaf bg-leaf-soft text-leaf-deep"
        : "border-line bg-card text-ink-soft"
    }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="animate-fade fixed inset-0 z-50 flex items-stretch justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="animate-rise flex w-full max-w-xl flex-col overflow-y-auto bg-card p-5 sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl sm:border sm:border-line sm:p-6">
        <h2 className="font-display text-2xl font-semibold tracking-tight break-words text-balance text-ink sm:text-3xl">
          {product ? L.editProductTitle : L.addProduct}
        </h2>

        <label
          htmlFor="prod-name"
          className="mt-4 block text-lg font-semibold text-ink-soft"
        >
          {L.name}
        </label>
        <input
          id="prod-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={L.productNamePh}
          maxLength={60}
          className="mt-1 h-16 w-full rounded-2xl border-2 border-line bg-paper px-4 text-2xl font-semibold text-ink focus:border-leaf"
        />

        <label
          htmlFor="prod-price"
          className="mt-4 block text-lg font-semibold text-ink-soft"
        >
          {L.price}
        </label>
        <div className="mt-1 flex items-center gap-2">
          <button
            type="button"
            aria-label="− ₱1"
            onClick={() => bump(-100)}
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-line bg-card text-ink active:scale-95"
          >
            <IconMinus className="h-7 w-7" />
          </button>
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-semibold text-ink-faint">
              ₱
            </span>
            <input
              id="prod-price"
              value={priceText}
              onChange={(e) => setPriceText(sanitizePrice(e.target.value))}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              className="tnum h-16 w-full rounded-2xl border-2 border-line bg-paper pr-3 pl-10 text-center text-3xl font-semibold text-ink focus:border-leaf"
            />
          </div>
          <button
            type="button"
            aria-label="+ ₱1"
            onClick={() => bump(100)}
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-leaf text-paper active:scale-95"
          >
            <IconPlus className="h-7 w-7" />
          </button>
        </div>

        <label
          htmlFor="prod-cost"
          className="mt-4 block text-lg font-semibold text-ink-soft"
        >
          {L.cost}
        </label>
        <div className="relative mt-1">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-semibold text-ink-faint">
            ₱
          </span>
          <input
            id="prod-cost"
            value={costText}
            onChange={(e) => setCostText(sanitizePrice(e.target.value))}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            className="tnum h-14 w-full rounded-2xl border-2 border-line bg-paper pr-3 pl-10 text-center text-2xl font-semibold text-ink focus:border-leaf"
          />
        </div>
        {profitPreview && (
          <p
            className={`tnum mt-1 text-base font-bold ${
              profitPreview.profitCents >= 0 ? "text-leaf-deep" : "text-brick"
            }`}
          >
            {L.unitProfit(
              formatPeso(profitPreview.profitCents),
              profitPreview.pct,
            )}
          </p>
        )}
        <p className="mt-1 text-base font-medium text-ink-faint">{L.costHint}</p>

        <p className="mt-4 text-lg font-semibold text-ink-soft">{L.stock}</p>
        <button
          type="button"
          onClick={() => setTrackStock((v) => !v)}
          className={`mt-1 h-14 w-full rounded-2xl border-2 text-xl font-bold active:scale-[0.99] ${
            trackStock
              ? "border-leaf bg-leaf text-paper"
              : "border-line bg-paper text-ink-faint"
          }`}
        >
          {trackStock ? (
            <span className="flex items-center justify-center gap-2">
              <IconCheck className="h-5 w-5" />
              {L.stockOn}
            </span>
          ) : (
            L.stockOff
          )}
        </button>
        {trackStock && (
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              aria-label="− 1"
              onClick={() => bumpStock(-1)}
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-line bg-card text-ink active:scale-95"
            >
              <IconMinus className="h-7 w-7" />
            </button>
            <input
              id="prod-stock"
              aria-label={L.stock}
              value={stockText}
              onChange={(e) => setStockText(sanitizeStock(e.target.value))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              className="tnum h-16 min-w-0 flex-1 rounded-2xl border-2 border-line bg-paper px-4 text-center text-3xl font-semibold text-ink focus:border-leaf"
            />
            <button
              type="button"
              aria-label="+ 1"
              onClick={() => bumpStock(1)}
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-leaf text-paper active:scale-95"
            >
              <IconPlus className="h-7 w-7" />
            </button>
          </div>
        )}

        <p className="mt-4 text-lg font-semibold text-ink-soft">{L.category}</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryId("")}
            className={chipClass(categoryId === "")}
          >
            {L.noCategory}
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={chipClass(categoryId === c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>

        <p className="mt-4 text-lg font-semibold text-ink-soft">{L.active}</p>
        <button
          type="button"
          onClick={() => setActive((v) => !v)}
          className={`mt-1 h-16 w-full rounded-2xl border-2 text-2xl font-bold active:scale-[0.99] ${
            active
              ? "border-leaf bg-leaf text-paper"
              : "border-line bg-paper text-ink-faint"
          }`}
        >
          {active ? (
            <span className="flex items-center justify-center gap-2">
              <IconCheck className="h-6 w-6" />
              {L.active}
            </span>
          ) : (
            L.inactive
          )}
        </button>

        {error && (
          <p className="mt-3 flex items-center gap-2 text-lg font-bold text-brick">
            <IconAlert className="h-5 w-5 shrink-0" />
            {error}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-16 rounded-2xl border-2 border-line bg-paper text-2xl font-bold text-ink-soft active:scale-[0.98] disabled:opacity-50"
          >
            {L.cancel}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="h-16 rounded-2xl bg-leaf text-2xl font-bold tracking-wide text-paper active:scale-[0.98] disabled:bg-line disabled:text-ink-faint"
          >
            {busy ? L.savingDots : L.save}
          </button>
        </div>
      </div>
    </div>
  );
}
