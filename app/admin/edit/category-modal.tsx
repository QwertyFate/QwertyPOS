"use client";

import { useState } from "react";
import { saveCategory } from "@/app/actions/categories";
import { useLabels } from "@/app/i18n-provider";
import type { Category } from "@/lib/types";
import { IconAlert } from "../../icons";

export default function CategoryModal({
  category,
  onClose,
  onSaved,
}: {
  category: Category | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const L = useLabels();
  const [name, setName] = useState(category?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const res = await saveCategory({ id: category?.id, name });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onSaved();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="animate-fade fixed inset-0 z-50 flex items-stretch justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="animate-rise flex w-full max-w-xl flex-col overflow-y-auto bg-card p-5 sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl sm:border sm:border-line sm:p-6">
        <h2 className="font-display text-2xl font-semibold tracking-tight break-words text-balance text-ink sm:text-3xl">
          {category ? L.editCategoryTitle : L.addCategory}
        </h2>

        <label
          htmlFor="cat-name"
          className="mt-4 block text-lg font-semibold text-ink-soft"
        >
          {L.name}
        </label>
        <input
          id="cat-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={L.categoryNamePh}
          maxLength={40}
          className="mt-1 h-16 w-full rounded-2xl border-2 border-line bg-paper px-4 text-2xl font-semibold text-ink focus:border-leaf"
        />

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
