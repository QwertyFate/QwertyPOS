import Link from "next/link";
import { hasMasterPin, isAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getLabels } from "@/lib/i18n";
import { stockText } from "@/lib/inventory";
import { formatPeso } from "@/lib/money";
import {
  MONITOR_PERIODS,
  fetchMonitor,
  resolvePeriod,
  type Bucket,
  type Trend,
} from "@/lib/monitor";
import { formatLongDate } from "@/lib/time";
import { IconAlert, IconChevronRight } from "../../icons";
import PinGate from "../pin-gate";

export const dynamic = "force-dynamic";

/** Top sellers / dead stock stay short; the full numbers live in Halig-i. */
const MAX_PRODUCTS = 8;
const MAX_DEAD_STOCK = 8;

function TrendChip({ pct }: { pct: Trend }) {
  if (pct === null) return null;
  const tone =
    pct > 0
      ? "bg-leaf-soft text-leaf-deep"
      : pct < 0
        ? "bg-brick-soft text-brick"
        : "bg-paper text-ink-soft";
  return (
    <span
      className={`tnum inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-bold ${tone}`}
    >
      {pct === 0 ? "•" : pct > 0 ? "▲" : "▼"} {Math.abs(pct)}%
    </span>
  );
}

/** Margin colour: ≥20% good, 10–20% OK, below 10% thin. */
function marginTone(pct: number): string {
  if (pct >= 20) return "bg-leaf-soft text-leaf-deep";
  if (pct >= 10) return "bg-ochre-soft text-ochre";
  return "bg-brick-soft text-brick";
}

function Insight({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "leaf" | "brick";
}) {
  return (
    <p
      className={`flex min-w-0 flex-wrap items-center gap-x-2 rounded-2xl px-3 py-1.5 text-base font-semibold break-words ${
        tone === "leaf"
          ? "bg-leaf-soft text-leaf-deep"
          : "bg-brick-soft text-brick"
      }`}
    >
      <span className="font-bold">{label}:</span>
      <span className="tnum min-w-0">{value}</span>
    </p>
  );
}

/**
 * Dependency-free bar chart: one flex column per bucket, height = share of
 * the biggest bucket. Each bar carries a `title` tooltip and the whole chart
 * has an aria-label, so it still reads fine on a phone or a screen reader.
 */
function BarChart({
  buckets,
  ariaLabel,
  tone = "leaf",
  tickEvery,
}: {
  buckets: Bucket[];
  ariaLabel: string;
  tone?: "leaf" | "ochre";
  tickEvery?: number;
}) {
  const max = Math.max(1, ...buckets.map((bucket) => bucket.cents));
  const stride = tickEvery ?? Math.max(1, Math.ceil(buckets.length / 6));
  const fill = tone === "leaf" ? "bg-leaf" : "bg-ochre";
  return (
    <div role="img" aria-label={ariaLabel}>
      <div className="flex h-36 items-end gap-[3px] sm:gap-1">
        {buckets.map((bucket) => {
          const height =
            bucket.cents > 0
              ? Math.max(4, Math.round((bucket.cents / max) * 100))
              : 2;
          return (
            <div
              key={bucket.key}
              title={`${bucket.title}: ${formatPeso(bucket.cents)}`}
              className="flex h-full min-w-0 flex-1 items-end"
            >
              <div
                className={`w-full rounded-t ${
                  bucket.cents > 0 ? fill : "bg-line"
                }`}
                style={{ height: `${height}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-[3px] sm:gap-1">
        {buckets.map((bucket, index) => (
          <span
            key={bucket.key}
            className="tnum min-w-0 flex-1 overflow-hidden text-center text-xs font-semibold whitespace-nowrap text-ink-faint"
          >
            {index % stride === 0 ? bucket.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export default async function MonitorPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const admin = await isAdmin();
  if (!admin) return <PinGate masterEnabled={hasMasterPin()} />;

  const sp = await searchParams;
  const L = await getLabels();
  const period = resolvePeriod(sp.p);
  const supabase = await getDb();
  const data = await fetchMonitor(supabase, period, L);
  const { totals, trends, chart } = data;

  const chartTitle =
    chart.grain === "day"
      ? L.chartDaily
      : chart.grain === "week"
        ? L.chartWeekly
        : L.chartMonthly;
  const rangeText = `${formatLongDate(data.from, L)} – ${formatLongDate(data.to, L)}`;
  const profitHint =
    totals.costedLines === 0
      ? L.profitNoCost
      : totals.unknownCostLines > 0
        ? L.profitPartial
        : null;
  const visibleProducts = data.products.slice(0, MAX_PRODUCTS);
  const maxProductRevenue = visibleProducts[0]?.revenueCents ?? 0;
  const visibleDeadStock = data.deadStock.slice(0, MAX_DEAD_STOCK);
  const bestProfit = data.bestProfit;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
          {L.monitor}
        </h2>
        <div className="flex flex-wrap gap-2">
          {MONITOR_PERIODS.map((option) => (
            <Link
              key={option}
              href={`/admin/monitor?p=${option}`}
              className={`flex h-12 items-center rounded-2xl border-2 px-4 text-base font-bold active:scale-95 ${
                option === period
                  ? "border-leaf bg-leaf-soft text-leaf-deep"
                  : "border-line bg-card text-ink-soft"
              }`}
            >
              {L.periodLabel(option)}
            </Link>
          ))}
        </div>
      </div>
      <p className="font-display mt-2 text-xl font-semibold text-ink-soft">
        {rangeText}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-base font-bold text-ink-soft">{L.salesTotal}</p>
          <p className="tnum font-display mt-1 text-3xl font-semibold text-leaf-deep">
            {formatPeso(totals.revenueCents)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-medium text-ink-faint">
            <TrendChip pct={trends.revenue} />
            {trends.revenue !== null && <span>{L.vsPrev}</span>}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-base font-bold text-ink-soft">{L.grossProfit}</p>
          {totals.profitCents !== null ? (
            <>
              <p className="tnum font-display mt-1 text-3xl font-semibold text-leaf-deep">
                {formatPeso(totals.profitCents)}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-medium text-ink-faint">
                <span className="tnum">
                  {L.marginLabel(totals.marginPct ?? 0)}
                </span>
                <TrendChip pct={trends.profit} />
              </p>
            </>
          ) : (
            <>
              <p className="font-display mt-1 text-3xl font-semibold text-ink-faint">
                —
              </p>
              <Link
                href="/admin/edit"
                className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-leaf-deep underline"
              >
                {L.setCost}
                <IconChevronRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-base font-bold text-ink-soft">{L.transactions}</p>
          <p className="tnum font-display mt-1 text-3xl font-semibold text-ink">
            {totals.transactions}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-medium text-ink-faint">
            <span className="tnum">
              {L.avgSale}: {formatPeso(totals.avgSaleCents)}
            </span>
            <TrendChip pct={trends.transactions} />
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-base font-bold text-ink-soft">{L.itemsSold}</p>
          <p className="tnum font-display mt-1 text-3xl font-semibold text-ink">
            {totals.itemsSold}
          </p>
          <p className="mt-1 text-sm font-medium text-ink-faint">
            {L.periodLabel(data.days)}
          </p>
        </div>
      </div>

      {profitHint && (
        <Link
          href="/admin/edit"
          className="mt-3 flex items-start gap-2 rounded-2xl border-2 border-ochre/30 bg-ochre-soft p-3 text-base font-semibold text-ochre active:scale-[0.99]"
        >
          <IconAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <span className="min-w-0 flex-1 break-words">{profitHint}</span>
          <IconChevronRight className="mt-0.5 h-5 w-5 shrink-0" />
        </Link>
      )}

      {totals.transactions === 0 ? (
        <p className="font-display mt-6 rounded-3xl border border-line bg-card p-8 text-center text-xl font-semibold text-ink-faint">
          {L.noSales}
        </p>
      ) : (
        <>
          <section className="mt-5 rounded-2xl border border-line bg-card p-4">
            <h3 className="font-display text-xl font-semibold text-ink">
              {chartTitle}
            </h3>
            <div className="mt-3">
              <BarChart buckets={chart.buckets} ariaLabel={chartTitle} />
            </div>
            {(chart.best || chart.lowest) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {chart.best && (
                  <Insight
                    label={L.chartBest}
                    value={`${chart.best.title} · ${formatPeso(chart.best.cents)}`}
                    tone="leaf"
                  />
                )}
                {chart.lowest && chart.lowest.key !== chart.best?.key && (
                  <Insight
                    label={L.chartLowest}
                    value={`${chart.lowest.title} · ${formatPeso(chart.lowest.cents)}`}
                    tone="brick"
                  />
                )}
              </div>
            )}
          </section>

          <section className="mt-4 rounded-2xl border border-line bg-card p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-ink">
                {L.byWeekday}
              </h3>
              <span className="text-sm font-semibold text-ink-faint">
                {L.byWeekdaySub}
              </span>
            </div>
            <div className="mt-3">
              <BarChart
                buckets={data.weekdays}
                ariaLabel={L.byWeekday}
                tone="ochre"
                tickEvery={1}
              />
            </div>
            {data.bestWeekday && (
              <div className="mt-3">
                <Insight
                  label={L.chartBest}
                  value={`${data.bestWeekday.title} · ${formatPeso(data.bestWeekday.cents)}`}
                  tone="leaf"
                />
              </div>
            )}
          </section>

          <section className="mt-4 rounded-2xl border border-line bg-card p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-ink">
                {L.byHour}
              </h3>
              {data.peakHour && (
                <span className="tnum text-sm font-semibold text-ink-faint">
                  {data.peakHour.title}
                </span>
              )}
            </div>
            <div className="mt-3">
              <BarChart
                buckets={data.hours}
                ariaLabel={L.byHour}
                tickEvery={3}
              />
            </div>
            {data.peakHour && (
              <div className="mt-3">
                <Insight
                  label={L.peakHour}
                  value={`${data.peakHour.title} · ${formatPeso(data.peakHour.cents)}`}
                  tone="leaf"
                />
              </div>
            )}
          </section>

          <section className="mt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-ink">
                {L.topProducts}
              </h3>
              {bestProfit && bestProfit.profitCents !== null && (
                <span className="min-w-0 text-base font-semibold break-words text-ink-soft">
                  {L.bestProfit}: {bestProfit.name}{" "}
                  <span className="tnum whitespace-nowrap text-leaf-deep">
                    {formatPeso(bestProfit.profitCents)}
                  </span>
                </span>
              )}
            </div>
            <ul className="mt-2 space-y-2">
              {visibleProducts.map((product) => (
                <li
                  key={product.name}
                  className="rounded-2xl border border-line bg-card p-3"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 font-semibold break-words text-ink">
                      {product.name}
                    </span>
                    <span className="tnum shrink-0 font-semibold text-leaf-deep">
                      {formatPeso(product.revenueCents)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-paper">
                    <div
                      className="h-full rounded-full bg-leaf"
                      style={{
                        width: `${
                          maxProductRevenue > 0
                            ? Math.max(
                                2,
                                Math.round(
                                  (product.revenueCents / maxProductRevenue) *
                                    100,
                                ),
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-faint">
                    <span className="tnum">× {product.quantity}</span>
                    {product.profitCents !== null &&
                    product.marginPct !== null ? (
                      <>
                        <span className="tnum">
                          {L.grossProfit}: {formatPeso(product.profitCents)}
                        </span>
                        <span
                          className={`tnum rounded-full px-2 py-0.5 ${marginTone(product.marginPct)}`}
                        >
                          {product.marginPct}%
                        </span>
                      </>
                    ) : (
                      <Link
                        href="/admin/edit"
                        className="text-leaf-deep underline"
                      >
                        {L.setCost}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {data.products.length > MAX_PRODUCTS && (
              <p className="mt-2 text-sm font-semibold text-ink-faint">
                {L.moreItems(data.products.length - MAX_PRODUCTS)}
              </p>
            )}
            <p className="mt-2 flex flex-wrap gap-3 text-sm font-semibold text-ink-faint">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-leaf" />
                {L.marginGood}
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-ochre" />
                {L.marginMid}
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-brick" />
                {L.marginLow}
              </span>
            </p>
          </section>
        </>
      )}

      <section className="mt-5">
        <h3 className="font-display text-xl font-semibold text-ink">
          {L.deadStockTitle}
        </h3>
        <p className="mt-1 text-base font-medium text-ink-soft">
          {L.deadStockSub}
        </p>
        {data.deadStock.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-line bg-leaf-soft p-3 text-base font-semibold text-leaf-deep">
            {L.deadStockNone}
          </p>
        ) : (
          <>
            {data.deadStockValueCents > 0 && (
              <p className="tnum mt-2 text-base font-bold text-ochre">
                {L.deadStockValue(formatPeso(data.deadStockValueCents))}
              </p>
            )}
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {visibleDeadStock.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card p-3 text-base font-semibold text-ink"
                >
                  <span className="line-clamp-2 min-w-0 leading-snug break-words">
                    {item.name}
                  </span>
                  <span className="tnum shrink-0 rounded-full border border-line bg-paper px-3 py-0.5 text-sm font-bold text-ink-soft">
                    {L.stock}: {stockText(item.stock, L)}
                  </span>
                </li>
              ))}
            </ul>
            {data.deadStock.length > MAX_DEAD_STOCK && (
              <p className="mt-2 text-sm font-semibold text-ink-faint">
                {L.moreItems(data.deadStock.length - MAX_DEAD_STOCK)}
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}

