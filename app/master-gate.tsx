"use client";

import { useEffect, useState } from "react";
import { masterLogin } from "@/app/actions/admin";
import { useLabels } from "./i18n-provider";
import { IconAlert, IconKey } from "./icons";

function pinOnly(value: string, max = 8): string {
  return value.replace(/\D/g, "").slice(0, max);
}

/**
 * Master lock panel (env `MASTER_PIN`), shown behind "Nakalimot sa PIN?" on the
 * Admin gate (`variant: "admin"`) and the POS gate (`variant: "pos"`).
 *
 * It opens both gates and — on the Admin gate — can replace the forgotten
 * Admin PIN in the same step (the new PIN fields are optional: leave them
 * blank to only unlock).
 */
export default function MasterGate({
  variant,
  onSuccess,
  onBack,
}: {
  variant: "admin" | "pos";
  onSuccess: () => void;
  onBack: () => void;
}) {
  const L = useLabels();
  const [masterPin, setMasterPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lockLeft, setLockLeft] = useState(0);
  const canReset = variant === "admin";

  useEffect(() => {
    if (lockLeft <= 0) return;
    const t = setInterval(() => setLockLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [lockLeft]);

  async function submit() {
    if (busy || lockLeft > 0) return;
    if (masterPin.length < 4) {
      setError(L.errPinLength);
      return;
    }
    if (canReset && (newPin || confirmPin)) {
      if (newPin.length < 4 || newPin.length > 8) {
        setError(L.errPinLength);
        return;
      }
      if (newPin !== confirmPin) {
        setError(L.errPinMatch);
        return;
      }
    }
    setBusy(true);
    setError(null);
    const res = canReset
      ? await masterLogin({ masterPin, newPin, confirmPin })
      : await masterLogin({ masterPin });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      setMasterPin("");
      if (res.error === "LOCKED") setLockLeft(15);
      return;
    }
    onSuccess();
  }

  const inputClass =
    "mt-1 h-[clamp(3.25rem,8dvh,4rem)] w-full rounded-2xl border-2 border-line bg-card px-4 text-xl font-bold tracking-[0.2em] text-ink outline-none placeholder:tracking-normal placeholder:text-ink-faint focus:border-ochre sm:text-2xl";
  const labelClass = "block text-base font-bold break-words text-ink-soft";

  return (
    <div
      className={`animate-rise mx-auto w-full rounded-3xl border border-line bg-card p-4 shadow-sm sm:p-6 ${
        canReset ? "sm:max-w-xl" : "sm:max-w-md"
      }`}
    >
      <div className="flex items-center justify-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ochre-soft text-ochre sm:h-12 sm:w-12">
          <IconKey className="h-5 w-5 sm:h-6 sm:w-6" />
        </span>
        <h2 className="font-display min-w-0 text-2xl leading-tight font-semibold tracking-tight break-words text-balance text-ink sm:text-3xl">
          {L.masterCard}
        </h2>
      </div>
      <p className="mt-1 text-center text-sm font-semibold break-words text-pretty text-ink-faint sm:text-base">
        {canReset ? L.masterResetHint : L.masterPosHint}
      </p>

      <label htmlFor="master-pin" className={`mt-4 ${labelClass}`}>
        {L.masterPinLabel}
      </label>
      <input
        id="master-pin"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        autoFocus
        value={masterPin}
        onChange={(e) => setMasterPin(pinOnly(e.target.value, 12))}
        className={inputClass}
      />

      {canReset && (
        <div className="mt-3 grid gap-x-3 gap-y-2 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="master-new-pin" className={labelClass}>
              {L.masterNewPinOptional}
            </label>
            <input
              id="master-new-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={newPin}
              onChange={(e) => setNewPin(pinOnly(e.target.value))}
              className={inputClass}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="master-confirm-pin" className={labelClass}>
              {L.confirmPin}
            </label>
            <input
              id="master-confirm-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={confirmPin}
              onChange={(e) => setConfirmPin(pinOnly(e.target.value))}
              className={inputClass}
            />
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="animate-pop mt-3 flex items-center justify-center gap-2 text-center text-base leading-snug font-bold break-words text-brick sm:text-lg"
        >
          <IconAlert className="h-5 w-5 shrink-0" />
          {error}
        </p>
      )}
      {lockLeft > 0 && (
        <p className="tnum mt-1 text-center text-base font-bold text-ink-faint sm:text-lg">
          {lockLeft}s
        </p>
      )}

      <button
        type="button"
        disabled={busy || lockLeft > 0 || masterPin.length < 4}
        onClick={submit}
        className="mt-4 flex min-h-16 w-full items-center justify-center rounded-2xl bg-ochre px-4 py-3 text-center text-xl leading-tight font-bold tracking-wide text-paper shadow-sm transition-[transform,background-color] duration-100 active:scale-[0.98] disabled:bg-line disabled:text-ink-faint sm:text-2xl"
      >
        {busy ? L.savingDots : L.masterOpen}
      </button>

      <button
        type="button"
        onClick={onBack}
        className="mt-2.5 flex min-h-12 w-full items-center justify-center rounded-2xl border-2 border-line bg-paper px-4 py-2.5 text-lg font-bold text-ink-soft active:scale-[0.98]"
      >
        {L.backToPin}
      </button>
    </div>
  );
}
