"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/types";
import { useLabels } from "./i18n-provider";
import { IconAlert, IconBackspace, IconLock } from "./icons";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clr", "0", "back"];

/**
 * Keys shrink with the viewport height (dvh) instead of pushing the card past
 * the bottom edge, so the whole pad stays centered on a tablet or a phone
 * without any scrolling.
 */
const KEY_CLASS =
  "flex h-[clamp(2.5rem,7.5dvh,4.25rem)] items-center justify-center rounded-2xl text-2xl font-semibold transition-[transform,background-color,border-color] duration-100 active:scale-95 disabled:opacity-40 sm:text-3xl";

/**
 * Numeric keypad shared by both PIN gates: the Admin panel (`adminLogin`) and
 * the optional staff POS PIN (`staffLogin`). A "LOCKED" answer from the server
 * action starts the 15 second countdown shown under the dots.
 *
 * The card is full width of its stage. From `sm` up it splits into two columns
 * (heading + dots + submit on the left, keypad on the right) so a landscape
 * tablet still has room to breathe; on phones the same blocks stack.
 */
export default function PinPad({
  title,
  hint,
  submit,
  onSuccess,
  footer,
}: {
  title: string;
  hint?: string | null;
  submit: (pin: string) => Promise<ActionResult>;
  onSuccess: () => void;
  /** Extra content under the login button (e.g. the master lock link). */
  footer?: ReactNode;
}) {
  const L = useLabels();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lockLeft, setLockLeft] = useState(0);

  useEffect(() => {
    if (lockLeft <= 0) return;
    const t = setInterval(() => setLockLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [lockLeft]);

  function press(key: string) {
    if (busy || lockLeft > 0) return;
    setError(null);
    if (key === "clr") {
      setPin("");
      return;
    }
    if (key === "back") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    setPin((p) => (p.length >= 8 ? p : p + key));
  }

  async function login() {
    if (busy || lockLeft > 0) return;
    if (pin.length < 4) {
      setError(L.errPinLength);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await submit(pin);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      setPin("");
      if (res.error === "LOCKED") setLockLeft(15);
      return;
    }
    onSuccess();
  }

  const dots = Math.max(4, pin.length);

  return (
    <div className="animate-rise w-full rounded-3xl border border-line bg-card p-3.5 shadow-sm sm:p-6">
      <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(15.5rem,17rem)] sm:gap-y-3">
        {/* Heading: icon sits beside the title so long titles wrap cleanly. */}
        <div className="flex flex-col gap-1 sm:col-start-1 sm:row-start-1">
          <div className="flex items-center justify-center gap-3 sm:justify-start">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-leaf-soft text-leaf sm:h-12 sm:w-12">
              <IconLock className="h-5 w-5 sm:h-6 sm:w-6" />
            </span>
            <h2 className="font-display min-w-0 text-2xl leading-tight font-semibold tracking-tight break-words text-balance text-ink sm:text-3xl">
              {title}
            </h2>
          </div>
          {hint ? (
            <p className="hide-short text-center text-sm font-semibold break-words text-pretty text-ink-faint sm:text-left sm:text-base">
              {hint}
            </p>
          ) : null}
        </div>

        {/* PIN dots: four hollow slots until the first key is pressed. */}
        <div className="flex h-11 items-center justify-center gap-3 rounded-2xl border-2 border-line bg-paper px-4 sm:col-start-1 sm:row-start-2 sm:h-14">
          {Array.from({ length: dots }).map((_, i) => (
            <span
              key={i}
              className={`h-2.5 w-2.5 rounded-full transition-all duration-150 sm:h-3 sm:w-3 ${
                i < pin.length ? "scale-110 bg-ink" : "bg-line-strong"
              }`}
            />
          ))}
        </div>

        {/* Messages: slot height is reserved so the keypad never jumps. */}
        <div
          aria-live="polite"
          className="flex min-h-5 flex-col items-center justify-center sm:col-start-1 sm:row-start-3 sm:min-h-7 sm:items-start"
        >
          {error && (
            <p
              role="alert"
              className="animate-pop flex items-center justify-center gap-2 text-center text-base leading-snug font-bold break-words text-brick sm:text-lg"
            >
              <IconAlert className="h-5 w-5 shrink-0" />
              {error}
            </p>
          )}
          {lockLeft > 0 && (
            <p className="tnum animate-pop text-base font-bold text-ink-faint sm:text-lg">
              {lockLeft}s
            </p>
          )}
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2 sm:col-start-2 sm:row-span-5 sm:row-start-1 sm:self-center">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              disabled={busy || lockLeft > 0}
              aria-label={
                key === "clr" ? L.clear : key === "back" ? L.backspace : key
              }
              onClick={() => press(key)}
              className={`${KEY_CLASS} ${
                key === "clr" || key === "back"
                  ? "border-2 border-ochre/25 bg-ochre-soft text-ochre"
                  : "border-2 border-line bg-paper text-ink active:border-leaf active:bg-leaf-soft"
              }`}
            >
              {key === "clr" ? (
                "C"
              ) : key === "back" ? (
                <IconBackspace className="h-6 w-6" />
              ) : (
                key
              )}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={busy || lockLeft > 0 || pin.length < 4}
          onClick={login}
          className="flex h-14 w-full items-center justify-center rounded-2xl bg-leaf px-4 text-2xl font-bold tracking-wide text-paper shadow-sm transition-[transform,background-color] duration-100 active:scale-[0.98] disabled:bg-line disabled:text-ink-faint sm:col-start-1 sm:row-start-4 sm:h-[clamp(3.5rem,9dvh,4.5rem)] sm:text-3xl"
        >
          {busy ? L.savingDots : L.login}
        </button>

        {footer ? (
          <div className="sm:col-start-1 sm:row-start-5">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}
