"use client";

import { useLabels } from "./i18n-provider";
import { IconAlert, IconRefresh } from "./icons";

export default function Error({ reset }: { reset: () => void }) {
  const L = useLabels();
  return (
    <div className="flex min-h-dvh flex-col bg-paper p-4 sm:p-6">
      <div className="animate-rise m-auto w-full max-w-lg rounded-3xl border border-line bg-card p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brick-soft text-brick">
          <IconAlert className="h-7 w-7" />
        </div>
        <h1 className="font-display mt-4 text-2xl font-semibold tracking-tight break-words text-balance text-ink sm:text-3xl">
          {L.errConnectTitle}
        </h1>
        <p className="mt-2 text-base font-medium break-words text-pretty text-ink-soft sm:text-lg">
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
