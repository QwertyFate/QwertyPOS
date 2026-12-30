"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminLogout } from "@/app/actions/admin";
import { useLabels } from "@/app/i18n-provider";
import { IconLock } from "../icons";

export default function LogoutButton() {
  const router = useRouter();
  const L = useLabels();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    await adminLogout();
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={busy}
      className="flex h-12 shrink-0 items-center gap-1.5 rounded-2xl border border-brick/20 bg-brick-soft px-3 text-base font-bold text-brick active:scale-95 disabled:opacity-50 sm:px-4 sm:text-lg"
    >
      <IconLock className="h-5 w-5" />
      {L.lock}
    </button>
  );
}
