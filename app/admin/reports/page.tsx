import Link from "next/link";
import { getDb } from "@/lib/db";
import { getLabels } from "@/lib/i18n";
import { formatPeso, toCents } from "@/lib/money";
import {
  dailyTotals,
  fetchItemsBySale,
  fetchSalesBetween,
  productTotals,
} from "@/lib/reports";
import {
  addDays,
  dayRangePH,
  daysInRange,
  formatLongDate,
  formatTimePH,
  resolveRange,
} from "@/lib/time";
import {
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
} from "../../icons";

export const dynamic = "force-dynamic";

/** Sale cards get heavy on a whole-year view; totals still cover every sale. */
const MAX_SALE_CARDS = 100;

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const L = await getLabels();
  const { from, to } = resolveRange({ from: sp.from, to: sp.to, date: sp.date });
  const singleDay = from === to;
  const span = daysInRange(from, to);

  const supabase = await getDb();
  const sales = await fetchSalesBetween(
    supabase,
    dayRangePH(from).start,
    dayRangePH(to).end,
    true,
  );
  const itemsBySale = await fetchItemsBySale(supabase, sales.map((s) => s.id));

  const totalCents = sales.reduce((sum, sale) => sum + toCents(sale.total), 0);
  const itemCount = sales.reduce((sum, sale) => sum + sale.item_count, 0);
  const days = dailyTotals(sales);
  const products = productTotals(itemsBySale);
  const visibleSales = sales.slice(0, MAX_SALE_CARDS);

  // Prev/next shift the whole window by its own length, so a single day steps
  // by one day (as before) and a month view steps by a month.
  const prevFrom = addDays(from, -span);
  const prevTo = addDays(to, -span);
  const nextFrom = addDays(from, span);
  const nextTo = addDays(to, span);
  const href = (f: string, t: string) =>
    f === t ? `/admin/reports?date=${f}` : `/admin/reports?from=${f}&to=${t}`;
  const exportQuery = singleDay ? `date=${from}` : `from=${from}&to=${to}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
          {L.reports}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={href(prevFrom, prevTo)}
            className="flex h-12 items-center gap-1 rounded-2xl border-2 border-line bg-card px-4 text-base font-bold text-ink-soft active:scale-95"
          >
            <IconChevronLeft className="h-4 w-4" />
            {L.prevDay}
          </Link>
          <Link
            href="/admin/reports"
            className="flex h-12 items-center rounded-2xl border-2 border-line bg-card px-4 text-base font-bold text-ink-soft active:scale-95"
          >
            {L.today}
          </Link>
          <Link
            href={href(nextFrom, nextTo)}
            className="flex h-12 items-center gap-1 rounded-2xl border-2 border-line bg-card px-4 text-base font-bold text-ink-soft active:scale-95"
          >
            {L.nextDay}
            <IconChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <p className="font-display mt-2 text-xl font-semibold text-ink-soft">
        {singleDay
          ? formatLongDate(from, L)
          : `${formatLongDate(from, L)} – ${formatLongDate(to, L)}`}
      </p>

      <form method="get" className="mt-3 flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="from" className="text-base font-bold text-ink-soft">
            {L.rangeFrom}
          </label>
          <input
            id="from"
            name="from"
            type="date"
            defaultValue={from}
            className="tnum h-12 rounded-xl border-2 border-line bg-card px-3 text-lg font-semibold text-ink focus:border-leaf"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="to" className="text-base font-bold text-ink-soft">
            {L.rangeTo}
          </label>
          <input
            id="to"
            name="to"
            type="date"
            defaultValue={to}
            className="tnum h-12 rounded-xl border-2 border-line bg-card px-3 text-lg font-semibold text-ink focus:border-leaf"
          />
        </div>
        <button
          type="submit"
          className="h-12 rounded-xl bg-ink px-5 text-base font-bold text-paper active:scale-95"
        >
          {L.view}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-base font-bold text-ink-soft">{L.exportCsv}</span>
        <a
          href={`/api/export/sales?${exportQuery}&kind=summary`}
          className="flex h-12 items-center gap-1.5 rounded-2xl border-2 border-line bg-card px-4 text-base font-bold text-leaf-deep active:scale-95"
        >
          <IconDownload className="h-4 w-4" />
          {L.exportSummary}
        </a>
        <a
          href={`/api/export/sales?${exportQuery}&kind=items`}
          className="flex h-12 items-center gap-1.5 rounded-2xl border-2 border-line bg-card px-4 text-base font-bold text-leaf-deep active:scale-95"
        >
          <IconDownload className="h-4 w-4" />
          {L.exportItems}
        </a>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-base font-bold text-ink-soft">{L.salesTotal}</p>
          <p className="tnum font-display mt-1 text-3xl font-semibold text-leaf-deep">
            {formatPeso(totalCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-base font-bold text-ink-soft">{L.transactions}</p>
          <p className="tnum font-display mt-1 text-3xl font-semibold text-ink">
            {sales.length}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-base font-bold text-ink-soft">{L.itemsSold}</p>
          <p className="tnum font-display mt-1 text-3xl font-semibold text-ink">
            {itemCount}
          </p>
        </div>
      </div>

      {products.length > 0 && (
        <section className="mt-5">
          <h3 className="font-display text-xl font-semibold text-ink">
            {L.productsSold}
          </h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {products.map((product) => (
              <li
                key={product.product_name}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card p-3 text-base font-semibold text-ink"
              >
                <span className="min-w-0 break-words">
                  {product.product_name}{" "}
                  <span className="tnum font-medium whitespace-nowrap text-ink-faint">
                    × {product.quantity}
                  </span>
                </span>
                <span className="tnum shrink-0">
                  {formatPeso(product.totalCents)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!singleDay && days.length > 0 && (
        <section className="mt-5">
          <h3 className="font-display text-xl font-semibold text-ink">
            {L.perDay}
          </h3>
          <ul className="mt-2 space-y-2">
            {[...days].reverse().map((day) => (
              <li
                key={day.date}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-card p-4"
              >
                <div>
                  <p className="tnum font-display text-lg font-semibold text-ink">
                    {day.date}
                  </p>
                  <p className="tnum text-base font-medium text-ink-faint">
                    {L.txLabel(day.transactions)} · {L.itemsLabel(day.itemsSold)}
                  </p>
                </div>
                <p className="tnum font-display text-xl font-semibold text-leaf-deep">
                  {formatPeso(day.totalCents)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sales.length > MAX_SALE_CARDS && (
        <p className="mt-4 rounded-2xl border border-line bg-paper p-3 text-base font-medium text-ink-soft">
          {L.latestOnly(MAX_SALE_CARDS)}
        </p>
      )}


      {sales.length === 0 ? (
        <p className="font-display mt-6 rounded-3xl border border-line bg-card p-8 text-center text-xl font-semibold text-ink-faint">
          {L.noSales}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleSales.map((sale) => {
            const items = itemsBySale.get(sale.id) ?? [];
            return (
              <li
                key={sale.id}
                className="rounded-2xl border border-line bg-card p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-semibold text-ink">
                      {L.saleNumber(sale.id.slice(0, 4).toUpperCase())}
                    </span>
                    <span className="tnum text-base font-medium text-ink-faint">
                      {formatTimePH(sale.created_at)}
                    </span>
                    {sale.status !== "completed" && (
                      <span className="rounded-full border border-line bg-paper px-3 py-0.5 text-sm font-bold text-ink-soft">
                        {sale.status}
                      </span>
                    )}
                  </div>
                  <span className="tnum font-display text-2xl font-semibold text-leaf-deep">
                    {formatPeso(toCents(sale.total))}
                  </span>
                </div>

                <details className="mt-2">
                  <summary className="cursor-pointer py-1 text-base font-bold text-leaf-deep">
                    {L.viewItems} · {L.itemsLabel(sale.item_count)}
                  </summary>
                  <ul className="mt-1 space-y-1 rounded-xl border border-line bg-paper p-3">
                    {items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-baseline justify-between gap-3 text-base font-medium text-ink"
                      >
                        <span className="min-w-0 break-words">
                          <span className="tnum font-semibold">
                            {item.quantity}×
                          </span>{" "}
                          {item.product_name}
                        </span>
                        <span className="tnum shrink-0 text-ink-soft">
                          {formatPeso(toCents(item.line_total))}
                        </span>
                      </li>
                    ))}
                    <li className="tnum flex items-baseline justify-between gap-3 border-t border-line pt-1.5 text-base font-semibold text-ink-soft">
                      <span>
                        {L.cash} {formatPeso(toCents(sale.cash))}
                      </span>
                      <span>
                        {L.change} {formatPeso(toCents(sale.change))}
                      </span>
                    </li>
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

