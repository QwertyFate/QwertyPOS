"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminLogin } from "@/app/actions/admin";
import { useLabels } from "@/app/i18n-provider";
import MasterGate from "../master-gate";
import PinPad from "../pin-pad";

/**
 * Admin panel gate: asks for the admin PIN and refreshes into the page.
 * When the server has a master PIN (`MASTER_PIN`), "Nakalimot sa PIN?" opens
 * the master lock, which unlocks Admin and can replace the forgotten PIN.
 */
export default function PinGate({
  masterEnabled = false,
}: {
  masterEnabled?: boolean;
}) {
  const router = useRouter();
  const L = useLabels();
  const [master, setMaster] = useState(false);

  if (master) {
    return (
      <MasterGate
        variant="admin"
        onSuccess={() => router.refresh()}
        onBack={() => setMaster(false)}
      />
    );
  }

  return (
    <PinPad
      title={L.enterPin}
      hint={L.pinHint}
      submit={adminLogin}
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
  );
}
