import Link from "next/link";
import { hasMasterPin, isAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getLabels } from "@/lib/i18n";
import type { Labels } from "@/lib/labels";
import { formatDateTimePH } from "@/lib/time";
import type { AuditLog } from "@/lib/types";
import PinGate from "../pin-gate";
import { IconChevronLeft, IconChevronRight } from "../../icons";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

function auditGroups(L: Labels): { key: string; label: string; like?: string }[] {
  return [
    { key: "all", label: L.auditAll },
    { key: "sales", label: L.auditSales, like: "sale.%" },
    { key: "products", label: L.auditProducts, like: "product.%" },
    { key: "stock", label: L.auditStock, like: "stock.%" },
    { key: "categories", label: L.auditCategories, like: "category.%" },
    { key: "pin", label: L.auditPin, like: "pin.%" },
    // matches both admin.login* and staff.login* (see app/actions/admin.ts)
    { key: "login", label: L.auditLogin, like: "%.login%" },
    { key: "settings", label: L.auditSettings, like: "setting.%" },
  ];
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string; page?: string }>;
}) {
  const admin = await isAdmin();
  if (!admin) return <PinGate masterEnabled={hasMasterPin()} />;

  const L = await getLabels();
  const GROUPS = auditGroups(L);
  const sp = await searchParams;
  const group = GROUPS.find((g) => g.key === sp.group) ?? GROUPS[0];
  const page = Math.max(1, Math.trunc(Number(sp.page) || 1));
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await getDb();
  let query = supabase
    .from("audit_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (group.like) query = query.like("action", group.like);

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);

  const logs = (data ?? []) as AuditLog[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
        {L.audit}
      </h2>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {GROUPS.map((g) => {
          const active = g.key === group.key;
          return (
            <Link
              key={g.key}
              href={g.key === "all" ? "/admin/audit" : `/admin/audit?group=${g.key}`}
              className={`flex h-12 shrink-0 items-center rounded-2xl border-2 px-4 text-base font-bold whitespace-nowrap active:scale-95 ${
                active
                  ? "border-leaf bg-leaf text-paper"
                  : "border-line bg-card text-ink-soft"
              }`}
            >
              {g.label}
            </Link>
          );
        })}
      </div>

      {logs.length === 0 ? (
        <p className="font-display mt-6 rounded-3xl border border-line bg-card p-8 text-center text-xl font-semibold text-ink-faint">
          {L.auditEmpty}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-card">
          {logs.map((log) => (
            <li key={log.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tnum text-base font-semibold text-ink-faint">
                  {formatDateTimePH(log.created_at, L)}
                </span>
                <span
                  className={`rounded-full border px-3 py-0.5 text-sm font-bold ${
                    log.actor === "Admin"
                      ? "border-leaf/25 bg-leaf-soft text-leaf-deep"
                      : "border-line bg-paper text-ink-soft"
                  }`}
                >
                  {log.actor}
                </span>
                <span className="max-w-full rounded-full border border-line bg-paper px-3 py-0.5 text-sm font-semibold break-all text-ink-faint">
                  {log.action}
                </span>
              </div>
              <p className="mt-1.5 text-lg leading-snug font-semibold break-words text-ink">
                {log.summary}
              </p>
              {log.details && (
                <details className="mt-1">
                  <summary className="cursor-pointer py-1 text-base font-bold text-leaf-deep">
                    {L.details}
                  </summary>
                  <pre className="mt-1 max-w-full overflow-x-auto rounded-xl border border-line bg-paper p-3 text-sm text-ink-soft">
                    {JSON.stringify(log.details, null, 2)}
                  </pre>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex items-center justify-between gap-2">
        {page > 1 ? (
          <Link
            href={`/admin/audit?${group.key === "all" ? "" : `group=${group.key}&`}page=${page - 1}`}
            className="flex h-12 items-center gap-1 rounded-2xl border-2 border-line bg-card px-4 text-base font-bold text-ink-soft active:scale-95"
          >
            <IconChevronLeft className="h-4 w-4" />
            {L.newer}
          </Link>
        ) : (
          <span />
        )}
        <span className="tnum text-base font-semibold text-ink-faint">
          {L.pageOf(page, pages)}
        </span>
        {page < pages ? (
          <Link
            href={`/admin/audit?${group.key === "all" ? "" : `group=${group.key}&`}page=${page + 1}`}
            className="flex h-12 items-center gap-1 rounded-2xl border-2 border-line bg-card px-4 text-base font-bold text-ink-soft active:scale-95"
          >
            {L.older}
            <IconChevronRight className="h-4 w-4" />
          </Link>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}
