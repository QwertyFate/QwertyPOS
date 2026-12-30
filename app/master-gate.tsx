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
    "mt-1 h-16 w-full rounded-2xl border-2 border-line bg-card px-4 text-2xl font-bold tracking-[0.2em] text-ink outline-none placeholder:tracking-normal placeholder:text-ink-faint focus:border-ochre";
  const labelClass = "mt-4 block text-base font-bold text-ink-soft";

  return (
    <div className="mx-auto mt-4 w-full max-w-md rounded-3xl border border-line bg-card p-6">
      <div className="flex justify-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ochre-soft text-ochre">
          <IconKey className="h-6 w-6" />
        </span>
      </div>
      <h2 className="font-display mt-3 text-center text-3xl font-semibold tracking-tight text-ink">
        {L.masterCard}
      </h2>
      <p className="mt-1 text-center text-base font-semibold text-ink-faint">
        {canReset ? L.masterResetHint : L.masterPosHint}
      </p>

      <label htmlFor="master-pin" className={labelClass}>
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
        <>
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
        </>
      )}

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

      <button
        type="button"
        disabled={busy || lockLeft > 0 || masterPin.length < 4}
        onClick={submit}
        className="mt-4 h-20 w-full rounded-2xl bg-ochre text-2xl font-bold tracking-wide text-paper shadow-sm active:scale-[0.99] disabled:bg-line disabled:text-ink-faint"
      >
        {busy ? L.savingDots : L.masterOpen}
      </button>

      <button
        type="button"
        onClick={onBack}
        className="mt-3 w-full rounded-2xl border-2 border-line bg-paper py-3 text-lg font-bold text-ink-soft active:scale-[0.99]"
      >
        {L.backToPin}
      </button>
    </div>
  );
}
