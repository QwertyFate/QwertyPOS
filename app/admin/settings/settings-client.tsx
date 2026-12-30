"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  changePin,
  saveStaffPin,
  setStaffPinEnabled,
  updateLanguage,
  updateStoreName,
} from "@/app/actions/admin";
import { useLabels } from "@/app/i18n-provider";
import { DICTS, LANGS, type Lang } from "@/lib/labels";
import { IconAlert, IconCheckCircle, IconKey } from "@/app/icons";

function pinOnly(value: string): string {
  return value.replace(/\D/g, "").slice(0, 8);
}

type Msg = { ok: boolean; text: string } | null;

function Message({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p
      className={`mt-3 flex items-center gap-2 text-lg font-bold ${
        msg.ok ? "text-leaf-deep" : "text-brick"
      }`}
    >
      {msg.ok ? (
        <IconCheckCircle className="h-5 w-5 shrink-0" />
      ) : (
        <IconAlert className="h-5 w-5 shrink-0" />
      )}
      {msg.text}
    </p>
  );
}

export default function SettingsClient({
  storeName,
  lang,
  staffPinEnabled,
  staffPinIsSet,
  masterEnabled,
}: {
  storeName: string;
  lang: Lang;
  staffPinEnabled: boolean;
  staffPinIsSet: boolean;
  /** True when the server has MASTER_PIN — unlocks + replaces a forgotten PIN. */
  masterEnabled: boolean;
}) {
  const router = useRouter();
  const L = useLabels();

  const [name, setName] = useState(storeName);
  const [nameBusy, setNameBusy] = useState(false);
  const [nameMsg, setNameMsg] = useState<Msg>(null);

  const [language, setLanguage] = useState<Lang>(lang);
  const [langBusy, setLangBusy] = useState(false);
  const [langMsg, setLangMsg] = useState<Msg>(null);

  const [staffOn, setStaffOn] = useState(staffPinEnabled);
  const [staffToggleBusy, setStaffToggleBusy] = useState(false);
  const [staffToggleMsg, setStaffToggleMsg] = useState<Msg>(null);
  const [staffNewPin, setStaffNewPin] = useState("");
  const [staffConfirmPin, setStaffConfirmPin] = useState("");
  const [staffPinBusy, setStaffPinBusy] = useState(false);
  const [staffPinMsg, setStaffPinMsg] = useState<Msg>(null);

  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const [pinMsg, setPinMsg] = useState<Msg>(null);

  async function saveName() {
    setNameBusy(true);
    setNameMsg(null);
    const res = await updateStoreName(name);
    setNameBusy(false);
    if (!res.ok) {
      setNameMsg({ ok: false, text: res.message });
      return;
    }
    setNameMsg({ ok: true, text: L.storeSaved });
    router.refresh();
  }

  async function chooseLanguage(next: Lang) {
    if (langBusy || next === language) return;
    setLangBusy(true);
    setLangMsg(null);
    const res = await updateLanguage(next);
    setLangBusy(false);
    if (!res.ok) {
      setLangMsg({ ok: false, text: res.message });
      return;
    }
    setLanguage(next);
    // Confirm in the language that was just picked.
    setLangMsg({ ok: true, text: DICTS[next].languageSaved });
    router.refresh();
  }

  async function toggleStaffPin() {
    if (staffToggleBusy) return;
    setStaffToggleBusy(true);
    setStaffToggleMsg(null);
    const next = !staffOn;
    const res = await setStaffPinEnabled(next);
    setStaffToggleBusy(false);
    if (!res.ok) {
      setStaffToggleMsg({ ok: false, text: res.message });
      return;
    }
    setStaffOn(next);
    setStaffToggleMsg({ ok: true, text: L.saved });
    router.refresh();
  }

  async function saveStaff() {
    setStaffPinBusy(true);
    setStaffPinMsg(null);
    const res = await saveStaffPin({
      newPin: staffNewPin,
      confirmPin: staffConfirmPin,
    });
    setStaffPinBusy(false);
    if (!res.ok) {
      setStaffPinMsg({ ok: false, text: res.message });
      return;
    }
    setStaffNewPin("");
    setStaffConfirmPin("");
    setStaffOn(true);
    setStaffToggleMsg(null);
    setStaffPinMsg({ ok: true, text: L.staffPinSaved });
    router.refresh();
  }

  async function savePin() {
    setPinBusy(true);
    setPinMsg(null);
    const res = await changePin({ currentPin, newPin, confirmPin });
    setPinBusy(false);
    if (!res.ok) {
      setPinMsg({ ok: false, text: res.message });
      return;
    }
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setPinMsg({ ok: true, text: L.pinSaved });
    router.refresh();
  }

  const inputClass =
    "mt-1 h-16 w-full rounded-2xl border-2 border-line bg-card px-4 text-2xl font-bold text-ink outline-none placeholder:text-ink-faint focus:border-leaf";
  const labelClass = "mt-4 block text-base font-bold text-ink-soft";
  const cardClass = "rounded-3xl border border-line bg-card p-5";
  const titleClass =
    "font-display text-2xl leading-tight font-semibold tracking-tight break-words text-balance text-ink";

  return (
    <div className="space-y-6">
      <section className={cardClass}>
        <h2 className={titleClass}>{L.storeName}</h2>
        <label htmlFor="store-name" className={labelClass}>
          {L.name}
        </label>
        <input
          id="store-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          className={inputClass}
        />
        <Message msg={nameMsg} />
        <button
          type="button"
          disabled={nameBusy}
          onClick={saveName}
          className="mt-4 h-16 w-full rounded-2xl bg-leaf text-2xl font-bold tracking-wide text-paper active:scale-[0.99] disabled:opacity-50"
        >
          {nameBusy ? L.savingDots : L.save}
        </button>
      </section>

      <section className={cardClass}>
        <h2 className={titleClass}>{L.languageCard}</h2>
        <p className="mt-1 text-base font-medium text-ink-faint">
          {L.languageHint}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {LANGS.map((code) => {
            const active = language === code;
            const label = code === "ceb" ? L.langCeb : L.langEn;
            return (
              <button
                key={code}
                type="button"
                disabled={langBusy}
                onClick={() => chooseLanguage(code)}
                aria-pressed={active}
                className={`h-16 rounded-2xl border-2 text-2xl font-bold active:scale-[0.98] disabled:opacity-50 ${
                  active
                    ? "border-leaf bg-leaf text-paper"
                    : "border-line bg-paper text-ink-soft"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <Message msg={langMsg} />
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className={titleClass}>{L.staffPinCard}</h2>
            <p className="mt-1 text-base font-medium text-ink-faint">
              {!staffPinIsSet && !staffOn
                ? L.errStaffPinMissing
                : L.staffPinHint}
            </p>
          </div>
          <button
            type="button"
            disabled={staffToggleBusy}
            onClick={toggleStaffPin}
            aria-pressed={staffOn}
            className={`flex h-14 min-w-32 shrink-0 items-center justify-center rounded-2xl border-2 px-5 text-xl font-bold active:scale-[0.98] disabled:opacity-50 ${
              staffOn
                ? "border-leaf bg-leaf text-paper"
                : "border-line bg-paper text-ink-faint"
            }`}
          >
            {staffOn ? L.staffPinOn : L.staffPinOff}
          </button>
        </div>
        <Message msg={staffToggleMsg} />

        <label htmlFor="staff-new-pin" className={labelClass}>
          {L.newPin}
        </label>
        <input
          id="staff-new-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={staffNewPin}
          onChange={(e) => setStaffNewPin(pinOnly(e.target.value))}
          className={inputClass}
        />

        <label htmlFor="staff-confirm-pin" className={`${labelClass} mt-3`}>
          {L.confirmPin}
        </label>
        <input
          id="staff-confirm-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={staffConfirmPin}
          onChange={(e) => setStaffConfirmPin(pinOnly(e.target.value))}
          className={inputClass}
        />

        <p className="mt-2 text-base font-medium text-ink-faint">
          {L.pinHintSetting}
        </p>
        <Message msg={staffPinMsg} />
        <button
          type="button"
          disabled={staffPinBusy}
          onClick={saveStaff}
          className="mt-4 h-16 w-full rounded-2xl bg-leaf text-2xl font-bold tracking-wide text-paper active:scale-[0.99] disabled:opacity-50"
        >
          {staffPinBusy ? L.savingDots : L.save}
        </button>
      </section>

      <section className={cardClass}>
        <h2 className={titleClass}>{L.changePin}</h2>
        <p className="mt-1 text-base font-medium text-ink-faint">
          {L.pinHintSetting}
        </p>
        {masterEnabled && (
          <p className="mt-3 flex items-start gap-2 rounded-2xl border-2 border-ochre/25 bg-ochre-soft p-3 text-base font-semibold text-ochre">
            <IconKey className="mt-0.5 h-5 w-5 shrink-0" />
            <span className="flex-1">{L.masterPinNote}</span>
          </p>
        )}

        <label htmlFor="cur-pin" className={labelClass}>
          {L.currentPin}
        </label>
        <input
          id="cur-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={currentPin}
          onChange={(e) => setCurrentPin(pinOnly(e.target.value))}
          className={inputClass}
        />

        <label htmlFor="new-pin" className={`${labelClass} mt-3`}>
          {L.newPin}
        </label>
        <input
          id="new-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={newPin}
          onChange={(e) => setNewPin(pinOnly(e.target.value))}
          className={inputClass}
        />

        <label htmlFor="confirm-pin" className={`${labelClass} mt-3`}>
          {L.confirmPin}
        </label>
        <input
          id="confirm-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={confirmPin}
          onChange={(e) => setConfirmPin(pinOnly(e.target.value))}
          className={inputClass}
        />

        <Message msg={pinMsg} />

        <button
          type="button"
          disabled={pinBusy}
          onClick={savePin}
          className="mt-4 h-16 w-full rounded-2xl bg-ink text-2xl font-bold tracking-wide text-paper active:scale-[0.99] disabled:opacity-50"
        >
          {pinBusy ? L.savingDots : L.save}
        </button>
      </section>
    </div>
  );
}
