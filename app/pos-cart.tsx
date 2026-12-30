"use client";

import { useState } from "react";
import { useLabels } from "./i18n-provider";
import { formatPeso, toCents } from "@/lib/money";
import type { SaleResult } from "@/lib/types";
import {
  IconAlert,
  IconBackspace,
  IconBanknote,
  IconBasket,
  IconCheckCircle,
  IconMinus,
  IconPlus,
  IconTrash,
  IconX,
} from "./icons";

export type CartLine = {
  productId: string;
  name: string;
  priceCents: number;
  qty: number;
};

export function CartPanel({
  lines,
  totalCents,
  onInc,
  onDec,
  onRemove,
  onPay,
}: {
  lines: CartLine[];
  totalCents: number;
  onInc: (id: string) => void;
  onDec: (id: string) => void;
  onRemove: (id: string) => void;
  onPay: () => void;
}) {
  const L = useLabels();
  const qty = lines.reduce((n, l) => n + l.qty, 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-baseline justify-between gap-2 border-b border-line px-4 py-3.5">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
          {L.basket}
        </h2>
        <span className="tnum text-base font-semibold text-ink-faint">
          {L.itemsLabel(qty)}
        </span>
      </div>

      {lines.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <IconBasket className="h-8 w-8 text-line-strong" />
          <p className="font-display text-xl font-semibold text-ink-faint">
            {L.basketEmpty}
          </p>
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-line overflow-y-auto px-4">
          {lines.map((line) => (
            <li key={line.productId} className="py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg leading-snug font-semibold break-words text-ink">
                    {line.name}
                  </p>
                  <p className="tnum mt-0.5 text-base font-medium text-ink-faint">
                    {formatPeso(line.priceCents)} × {line.qty}
                  </p>
                </div>
                <p className="tnum font-display shrink-0 text-xl font-semibold text-ink">
                  {formatPeso(line.priceCents * line.qty)}
                </p>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`${L.delete} ${line.name}`}
                  onClick={() => onRemove(line.productId)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-brick/20 bg-brick-soft text-brick active:scale-95"
                >
                  <IconTrash className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="−"
                  onClick={() => onDec(line.productId)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line bg-card text-ink active:scale-95"
                >
                  <IconMinus className="h-5 w-5" />
                </button>
                <span className="tnum w-10 text-center text-2xl font-bold text-ink">
                  {line.qty}
                </span>
                <button
                  type="button"
                  aria-label="+"
                  onClick={() => onInc(line.productId)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-leaf text-paper active:scale-95"
                >
                  <IconPlus className="h-5 w-5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-line bg-card p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-bold tracking-[0.18em] text-ink-faint uppercase">
            {L.total}
          </span>
          <span className="tnum font-display text-4xl font-semibold text-leaf-deep">
            {formatPeso(totalCents)}
          </span>
        </div>
        <button
          type="button"
          disabled={lines.length === 0}
          onClick={onPay}
          className="mt-3 h-20 w-full rounded-2xl bg-leaf text-3xl font-bold tracking-wide text-paper shadow-sm active:scale-[0.99] disabled:bg-line disabled:text-ink-faint"
        >
          {L.pay}
        </button>
      </div>
    </div>
  );
}

const BILLS = [20, 50, 100, 200, 500, 1000];

export function PayModal({
  totalCents,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  totalCents: number;
  busy: boolean;
  error: string | null;
  onConfirm: (cashCents: number) => void;
  onClose: () => void;
}) {
  const L = useLabels();
  const [cashText, setCashText] = useState("");

  const cashCents = Math.round((parseFloat(cashText || "0") || 0) * 100);
  const enough = cashCents >= totalCents;
  const changeCents = cashCents - totalCents;
  const missingCents = totalCents - cashCents;

  function press(key: string) {
    setCashText((prev) => {
      if (key === "back") return prev.slice(0, -1);
      if (key === ".") {
        if (prev.includes(".")) return prev;
        return prev === "" ? "0." : prev + ".";
      }
      const next = prev + key;
      if (next.length > 9) return prev;
      const dot = next.indexOf(".");
      if (dot !== -1 && next.length - dot - 1 > 2) return prev;
      if (/^0\d/.test(next)) return prev;
      return next;
    });
  }

  const displayCash = cashText === "" ? "0" : cashText;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="animate-fade fixed inset-0 z-50 flex items-stretch justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="animate-rise flex w-full max-w-3xl flex-col overflow-y-auto bg-card p-5 sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl sm:border sm:border-line sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-[0.18em] text-ink-faint uppercase">
              {L.total}
            </p>
            <p className="tnum font-display text-4xl leading-tight font-semibold break-words text-leaf-deep sm:text-5xl">
              {formatPeso(totalCents)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex h-14 shrink-0 items-center gap-2 rounded-2xl border-2 border-line bg-paper px-5 text-lg font-bold text-ink-soft active:scale-95 disabled:opacity-50"
          >
            <IconX className="h-5 w-5" />
            {L.cancel}
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {/* Left: cash display + keypad */}
          <div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-lg font-bold text-ink-soft">
                <IconBanknote className="h-5 w-5 text-ink-faint" />
                {L.cash}
              </span>
              <button
                type="button"
                onClick={() => setCashText("")}
                className="h-10 rounded-xl border-2 border-line bg-paper px-3 text-base font-bold text-ink-soft active:scale-95"
              >
                {L.clear}
              </button>
            </div>
            <div className="tnum font-display mt-1.5 flex h-20 items-center justify-end rounded-2xl border-2 border-line bg-paper px-4 text-3xl font-semibold text-ink sm:text-4xl">
              ₱{displayCash}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0"].map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => press(key)}
                    className="h-16 rounded-2xl border-2 border-line bg-card text-3xl font-semibold text-ink active:scale-95 active:bg-line/40"
                  >
                    {key}
                  </button>
                ),
              )}
              <button
                type="button"
                aria-label={L.backspace}
                onClick={() => press("back")}
                className="flex h-16 items-center justify-center rounded-2xl border-2 border-ochre/25 bg-ochre-soft text-ochre active:scale-95"
              >
                <IconBackspace className="h-7 w-7" />
              </button>
            </div>
          </div>

          {/* Right: bills + sukli + confirm */}
          <div className="flex flex-col">
            <p className="text-lg font-bold text-ink-soft">{L.billsLabel}</p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {BILLS.map((bill) => (
                <button
                  key={bill}
                  type="button"
                  onClick={() => setCashText(String(bill))}
                  className="tnum h-14 rounded-2xl border-2 border-line bg-card text-xl font-semibold text-ink active:scale-95 active:border-leaf"
                >
                  ₱{bill}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCashText((totalCents / 100).toFixed(2))}
              className="mt-2 h-14 w-full rounded-2xl border-2 border-leaf/40 bg-leaf-soft text-xl font-bold text-leaf-deep active:scale-95"
            >
              {L.exact}
            </button>

            {enough ? (
              <div className="mt-3 rounded-2xl bg-leaf p-4 text-paper">
                <p className="text-sm font-bold tracking-[0.18em] text-paper/75 uppercase">
                  {L.change}
                </p>
                <p className="tnum font-display text-5xl leading-none font-semibold">
                  {formatPeso(changeCents)}
                </p>
              </div>
            ) : (
              <div className="mt-3 rounded-2xl border border-brick/20 bg-brick-soft p-4 text-brick">
                <p className="text-base font-bold">{L.notEnough}</p>
                <p className="tnum font-display text-4xl font-semibold">
                  {formatPeso(missingCents)}
                </p>
              </div>
            )}

            {error && (
              <p className="mt-2 flex items-center justify-center gap-2 text-center text-base font-bold text-brick">
                <IconAlert className="h-5 w-5 shrink-0" />
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={!enough || busy}
              onClick={() => onConfirm(cashCents)}
              className="mt-3 h-20 w-full rounded-2xl bg-leaf text-3xl font-bold tracking-wide text-paper shadow-sm active:scale-[0.99] disabled:bg-line disabled:text-ink-faint"
            >
              {busy ? L.saving : L.confirmPay}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DoneModal({
  result,
  onNew,
}: {
  result: SaleResult;
  onNew: () => void;
}) {
  const L = useLabels();
  return (
    <div className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm">
      <div className="animate-pop max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-card p-5 text-center sm:p-7">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-leaf-soft text-leaf">
          <IconCheckCircle className="h-9 w-9" />
        </div>
        <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight break-words text-balance text-leaf-deep sm:text-4xl">
          {L.thankYou}
        </h2>
        <p className="tnum mt-1 text-base font-semibold text-ink-faint">
          {L.saleNumber(result.sale_id.slice(0, 4).toUpperCase())}
        </p>

        <div className="mt-5 divide-y divide-line rounded-2xl border border-line bg-paper px-4 text-left text-lg font-semibold">
          <div className="flex items-center justify-between py-3">
            <span className="text-ink-soft">{L.total}</span>
            <span className="tnum text-ink">
              {formatPeso(toCents(result.total))}
            </span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-ink-soft">{L.cash}</span>
            <span className="tnum text-ink">
              {formatPeso(toCents(result.cash))}
            </span>
          </div>
        </div>

        <div className="mt-3 rounded-2xl bg-leaf p-4 text-paper">
          <p className="text-sm font-bold tracking-[0.18em] text-paper/75 uppercase">
            {L.change}
          </p>
          <p className="tnum font-display text-5xl leading-none font-semibold break-words sm:text-6xl">
            {formatPeso(toCents(result.change))}
          </p>
        </div>

        <button
          type="button"
          onClick={onNew}
          className="mt-5 h-20 w-full rounded-2xl bg-ink text-2xl font-bold tracking-wide text-paper active:scale-[0.99]"
        >
          {L.newSale}
        </button>
      </div>
    </div>
  );
}

