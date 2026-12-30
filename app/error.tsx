"use client";

import { useLabels } from "./i18n-provider";
import { IconAlert, IconRefresh } from "./icons";

export default function Error({ reset }: { reset: () => void }) {
  const L = useLabels();
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-6">
      <div className="w-full max-w-lg rounded-3xl border border-line bg-card p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brick-soft text-brick">
          <IconAlert className="h-7 w-7" />
        </div>
        <h1 className="font-display mt-4 text-3xl font-semibold tracking-tight text-ink">
          {L.errConnectTitle}
        </h1>
        <p className="mt-2 text-lg font-medium text-ink-soft">
          {L.errConnectBody}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-ink text-xl font-bold text-paper active:scale-[0.99]"
        >
          <IconRefresh className="h-5 w-5" />
          {L.retry}
        </button>
      </div>
    </div>
  );
}
