"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { staffLogin } from "@/app/actions/admin";
import { useLabels } from "@/app/i18n-provider";
import MasterGate from "./master-gate";
import PinPad from "./pin-pad";

/**
 * Shown on `/` instead of the POS while the optional POS PIN is switched on
 * (Admin → Setting → PIN sa POS) and the staff session is not unlocked yet.
 * With a master PIN configured, "Nakalimot sa PIN?" opens the master lock,
 * which unlocks the POS and the Admin panel.
 */
export default function StaffGate({
  storeName,
  masterEnabled = false,
}: {
  storeName: string;
  masterEnabled?: boolean;
}) {
  const router = useRouter();
  const L = useLabels();
  const [master, setMaster] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-card/90 px-4 py-3 backdrop-blur">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.22em] text-ink-faint uppercase">
            {L.storeEyebrow}
          </p>
          <h1 className="font-display line-clamp-2 text-2xl leading-tight font-semibold tracking-tight break-words text-ink sm:text-3xl">
            {storeName}
          </h1>
        </div>
      </header>
      {/* m-auto centers the card in the leftover height without ever clipping
          the top when the viewport is short. */}
      <main className="flex flex-1 flex-col px-3 py-3 sm:px-4 sm:py-4">
        <div className="m-auto w-full max-w-md sm:max-w-2xl">
          {master ? (
            <MasterGate
              variant="pos"
              onSuccess={() => router.refresh()}
              onBack={() => setMaster(false)}
            />
          ) : (
            <PinPad
              title={L.enterStaffPin}
              hint={L.staffPinHint}
              submit={staffLogin}
              onSuccess={() => router.refresh()}
              footer={
                masterEnabled ? (
                  <button
                    type="button"
                    onClick={() => setMaster(true)}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border-2 border-ochre/25 bg-ochre-soft px-4 py-2 text-lg font-bold text-ochre active:scale-[0.98] sm:min-h-12 sm:py-2.5"
                  >
                    {L.forgotPin}
                  </button>
                ) : null
              }
            />
          )}
        </div>
      </main>
    </div>
  );
}
