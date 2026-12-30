"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/types";
import { useLabels } from "./i18n-provider";
import { IconAlert, IconBackspace, IconLock } from "./icons";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clr", "0", "back"];

/**
 * Numeric keypad shared by both PIN gates: the Admin panel (`adminLogin`) and
 * the optional staff POS PIN (`staffLogin`). A "LOCKED" answer from the server
 * action starts the 15 second countdown shown under the dots.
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

  return (
    <div className="mx-auto mt-4 w-full max-w-md rounded-3xl border border-line bg-card p-6">
      <div className="flex justify-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-leaf-soft text-leaf">
          <IconLock className="h-6 w-6" />
        </span>
      </div>
      <h2 className="font-display mt-3 text-center text-3xl font-semibold tracking-tight text-ink">
        {title}
      </h2>
      {hint ? (
        <p className="mt-1 text-center text-base font-semibold text-ink-faint">
          {hint}
        </p>
      ) : null}

      <div className="mt-5 flex h-16 items-center justify-center rounded-2xl border-2 border-line bg-paper">
        {pin.length === 0 ? (
          <span className="text-2xl font-bold tracking-[0.3em] text-line-strong">
            _ _ _ _
          </span>
        ) : (
          <span className="text-4xl font-bold tracking-[0.4em] text-ink">
            {"●".repeat(pin.length)}
          </span>
        )}
      </div>

      {error && (
        <p className="mt-3 flex items-center justify-center gap-2 text-center text-lg font-bold text-brick">
          <IconAlert className="h-5 w-5 shrink-0" />
          {error}
        </p>
      )}
      {lockLeft > 0 && (
        <p className="tnum mt-1 text-center text-lg font-bold text-ink-faint">
          {lockLeft}s
        </p>
      )}

      <div className="mt-5 grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={busy || lockLeft > 0}
            aria-label={
              key === "clr" ? L.clear : key === "back" ? L.backspace : key
            }
            onClick={() => press(key)}
            className={`flex h-16 items-center justify-center rounded-2xl text-3xl font-semibold active:scale-95 disabled:opacity-40 ${
              key === "clr" || key === "back"
                ? "border-2 border-ochre/25 bg-ochre-soft text-2xl text-ochre"
                : "border-2 border-line bg-paper text-ink active:bg-line/40"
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
        className="mt-4 h-20 w-full rounded-2xl bg-leaf text-3xl font-bold tracking-wide text-paper shadow-sm active:scale-[0.99] disabled:bg-line disabled:text-ink-faint"
      >
        {busy ? L.savingDots : L.login}
      </button>
      {footer}
    </div>
  );
}
