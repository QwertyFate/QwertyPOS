import type { ReactNode } from "react";
import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { getLabels } from "@/lib/i18n";
import { IconArrowLeft } from "../icons";
import LogoutButton from "./logout-button";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await isAdmin();
  const L = await getLabels();

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-2 border-b border-line bg-card/95 px-3 py-2.5 backdrop-blur sm:px-4">
        <Link
          href="/"
          className="flex h-12 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-line bg-paper px-3 text-base font-bold text-ink-soft active:scale-95 sm:px-4 sm:text-lg"
        >
          <IconArrowLeft className="h-5 w-5" />
          {L.backToPos}
        </Link>
        <h1 className="font-display min-w-0 truncate text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          {L.admin}
        </h1>
        {admin ? (
          <LogoutButton />
        ) : (
          <span className="w-16 shrink-0" aria-hidden="true" />
        )}
      </header>
      {admin ? (
        <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-16">
          {children}
        </main>
      ) : (
        /* PIN gate: centered in the leftover height, no scrolling. */
        <main className="flex flex-1 flex-col px-3 py-3 sm:px-4 sm:py-4">
          <div className="m-auto w-full max-w-md sm:max-w-2xl">{children}</div>
        </main>
      )}
    </div>
  );
}
