import Link from "next/link";
import { hasMasterPin, isAdmin } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { getLabels } from "@/lib/i18n";
import type { Labels } from "@/lib/labels";
import {
  IconAlert,
  IconBox,
  IconChart,
  IconChevronRight,
  IconClock,
  IconPencil,
  IconSliders,
  IconTrend,
} from "../icons";
import PinGate from "./pin-gate";

export const dynamic = "force-dynamic";

function tiles(L: Labels) {
  return [
    {
      href: "/admin/monitor",
      Icon: IconTrend,
      title: L.monitor,
      sub: L.monitorSub,
    },
    {
      href: "/admin/edit",
      Icon: IconPencil,
      title: L.editMode,
      sub: L.editModeSub,
    },
    {
      href: "/admin/inventory",
      Icon: IconBox,
      title: L.inventory,
      sub: L.inventorySub,
    },
    {
      href: "/admin/reports",
      Icon: IconChart,
      title: L.reports,
      sub: L.reportsSub,
    },
    {
      href: "/admin/audit",
      Icon: IconClock,
      title: L.audit,
      sub: L.auditSub,
    },
    {
      href: "/admin/settings",
      Icon: IconSliders,
      title: L.settings,
      sub: L.settingsSub,
    },
  ];
}

export default async function AdminHome() {
  const admin = await isAdmin();
  if (!admin) return <PinGate masterEnabled={hasMasterPin()} />;

  const [isDefault, L] = await Promise.all([
    getSetting("admin_pin_is_default").then((v) => v === "true"),
    getLabels(),
  ]);

  return (
    <div>
      {isDefault && (
        <Link
          href="/admin/settings"
          className="animate-rise mb-4 flex items-start gap-3 rounded-2xl border-2 border-ochre/30 bg-ochre-soft p-4 text-lg font-semibold text-ochre active:scale-[0.99]"
        >
          <IconAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <span className="min-w-0 flex-1 break-words">{L.defaultPinWarning}</span>
          <IconChevronRight className="mt-0.5 h-5 w-5 shrink-0" />
        </Link>
      )}
      {/* 2 columns on tablet, 3 on wide screens; cards grow with long titles. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {tiles(L).map(({ href, Icon, title, sub }, index) => (
          <Link
            key={href}
            href={href}
            style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
            className="animate-rise flex min-h-32 flex-col rounded-2xl border-2 border-line bg-card p-5 transition active:scale-[0.98] active:border-leaf active:bg-leaf-soft sm:p-6"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-leaf-soft text-leaf">
              <Icon className="h-5 w-5" />
            </span>
            <span className="font-display mt-3 text-2xl leading-tight font-semibold tracking-tight break-words text-balance text-ink sm:mt-4 sm:text-3xl">
              {title}
            </span>
            <span className="mt-auto flex items-end justify-between gap-2 pt-2">
              <span className="min-w-0 text-base leading-snug font-medium break-words text-ink-faint sm:text-lg">
                {sub}
              </span>
              <IconChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
