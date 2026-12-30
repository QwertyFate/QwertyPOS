import type { SupabaseClient } from "@supabase/supabase-js";
import type { Labels } from "./labels";
import { toCents } from "./money";
import { fetchItemsBySale, fetchSalesBetween } from "./reports";
import {
  addDays,
  datePH,
  dayRangePH,
  daysInRange,
  formatLongDate,
  hourPH,
  todayPH,
  weekdayOf,
} from "./time";
import type { SaleItem } from "./types";

/**
 * Data behind Admin → Monitor: the charts and profit numbers for a rolling
 * window of days (today included). Sales and items come from lib/reports.ts,
 * the same queries the Halig-i page and the CSV exports use, so the Monitor
 * can never disagree with them.
 *
 * Profit needs a cost ("Puhunan") per item. `sale_items.unit_cost` snapshots
 * it at sale time (see supabase/migrations/0002_cost.sql); lines sold before a
 * cost was set have NULL and are reported separately as "unknown", never as
 * zero profit.
 */

/** Periods the Monitor page offers, in days (365 = "1 year"). */
export const MONITOR_PERIODS = [7, 30, 90, 365] as const;
export type MonitorPeriod = (typeof MONITOR_PERIODS)[number];
export const DEFAULT_MONITOR_PERIOD: MonitorPeriod = 30;

/** Reads `?p=`; anything unexpected falls back to the default period. */
export function resolvePeriod(raw: string | string[] | undefined): MonitorPeriod {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return (MONITOR_PERIODS as readonly number[]).includes(value)
    ? (value as MonitorPeriod)
    : DEFAULT_MONITOR_PERIOD;
}

/** Bucket size of the main sales chart. */
export type Grain = "day" | "week" | "month";

export type Bucket = {
  key: string;
  /** Short label under the bar. */
  label: string;
  /** Longer label for tooltips / aria (e.g. "Disyembre 3, 2026"). */
  title: string;
  /** Value in centavos (an average for the weekday bars). */
  cents: number;
};

/** Rounded % change vs the previous period; `null` when there is no baseline. */
export type Trend = number | null;

export type ProductStat = {
  name: string;
  quantity: number;
  revenueCents: number;
  /** `null` when none of this product's lines had a cost set. */
  profitCents: number | null;
  /** Profit as a % of the costed revenue; `null` when unknown. */
  marginPct: number | null;
};

export type DeadStockItem = {
  id: string;
  name: string;
  stock: number | null;
};

export type MonitorData = {
  period: MonitorPeriod;
  from: string;
  to: string;
  days: number;
  totals: {
    revenueCents: number;
    transactions: number;
    itemsSold: number;
    avgSaleCents: number;
    profitCents: number | null;
    marginPct: number | null;
    /** Lines that carried a cost (profit known) / didn't (profit unknown). */
    costedLines: number;
    unknownCostLines: number;
  };
  trends: {
    revenue: Trend;
    profit: Trend;
    transactions: Trend;
    avgSale: Trend;
  };
  chart: {
    grain: Grain;
    buckets: Bucket[];
    best: Bucket | null;
    lowest: Bucket | null;
  };
  weekdays: Bucket[];
  bestWeekday: Bucket | null;
  hours: Bucket[];
  peakHour: Bucket | null;
  /** Every product sold in the window, biggest revenue first. */
  products: ProductStat[];
  bestProfit: ProductStat | null;
  /** Active products with zero sales in the window. */
  deadStock: DeadStockItem[];
  /** Stock × cost sitting in `deadStock` (only items with stock + cost). */
  deadStockValueCents: number;
};

type ItemMoney = {
  revenueCents: number;
  profitCents: number;
  costedRevenueCents: number;
  costedLines: number;
  unknownLines: number;
};

function emptyMoney(): ItemMoney {
  return {
    revenueCents: 0,
    profitCents: 0,
    costedRevenueCents: 0,
    costedLines: 0,
    unknownLines: 0,
  };
}

function addLine(money: ItemMoney, item: SaleItem): void {
  const lineCents = toCents(item.line_total);
  money.revenueCents += lineCents;
  if (item.unit_cost === null || item.unit_cost === undefined) {
    money.unknownLines += 1;
    return;
  }
  money.costedLines += 1;
  money.costedRevenueCents += lineCents;
  money.profitCents += lineCents - toCents(item.unit_cost) * item.quantity;
}

function sumLines(itemsBySale: Map<string, SaleItem[]>): ItemMoney {
  const money = emptyMoney();
  for (const items of itemsBySale.values()) {
    for (const item of items) addLine(money, item);
  }
  return money;
}

function marginOf(profitCents: number, revenueCents: number): number | null {
  if (revenueCents <= 0) return null;
  return Math.round((profitCents / revenueCents) * 100);
}

function trendOf(current: number, previous: number): Trend {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function shortDate(date: string, labels: Labels): string {
  const [, month, day] = date.split("-").map(Number);
  return `${labels.months[month - 1].slice(0, 3)} ${day}`;
}

/** e.g. 5 -> "5a", 12 -> "12p", 17 -> "5p" (hour tick labels). */
function hourShort(hour: number): string {
  return `${hour % 12 || 12}${hour < 12 ? "a" : "p"}`;
}

/** e.g. 5 -> "5 AM", 13 -> "1 PM", 24 -> "12 AM". */
function hourText(hour: number): string {
  const h = hour % 24;
  return `${h % 12 || 12} ${h >= 12 ? "PM" : "AM"}`;
}

/** Store hours shown on the peak-hours chart even when nothing sold then. */
const DEFAULT_OPEN_HOUR = 5;
const DEFAULT_CLOSE_HOUR = 21;

/** Monday first — the way a week is read in the Philippines. */
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function buildChartBuckets(
  grain: Grain,
  from: string,
  to: string,
  perDay: Map<string, number>,
  labels: Labels,
): Bucket[] {
  const buckets: Bucket[] = [];

  if (grain === "day") {
    for (let date = from; date <= to; date = addDays(date, 1)) {
      buckets.push({
        key: date,
        label: shortDate(date, labels),
        title: formatLongDate(date, labels),
        cents: perDay.get(date) ?? 0,
      });
    }
    return buckets;
  }

  if (grain === "week") {
    for (let start = from; start <= to; start = addDays(start, 7)) {
      const weekEnd = addDays(start, 6);
      const end = weekEnd <= to ? weekEnd : to;
      let cents = 0;
      for (let date = start; date <= end; date = addDays(date, 1)) {
        cents += perDay.get(date) ?? 0;
      }
      buckets.push({
        key: start,
        label: shortDate(start, labels),
        title: `${shortDate(start, labels)} – ${shortDate(end, labels)}`,
        cents,
      });
    }
    return buckets;
  }

  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  const multiYear = fromYear !== toYear;
  let year = fromYear;
  let month = fromMonth;
  while (year < toYear || (year === toYear && month <= toMonth)) {
    const key = `${year}-${String(month).padStart(2, "0")}`;
    let cents = 0;
    for (const [date, dayCents] of perDay) {
      if (date.startsWith(key)) cents += dayCents;
    }
    const short = labels.months[month - 1].slice(0, 3);
    buckets.push({
      key,
      label: multiYear ? `${short} ${String(year).slice(2)}` : short,
      title: `${labels.months[month - 1]} ${year}`,
      cents,
    });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return buckets;
}

function buildWeekdays(
  from: string,
  span: number,
  perDay: Map<string, number>,
  labels: Labels,
): Bucket[] {
  const totals = Array.from({ length: 7 }, () => ({ cents: 0, days: 0 }));
  for (let i = 0; i < span; i += 1) {
    const date = addDays(from, i);
    const weekday = weekdayOf(date);
    totals[weekday].cents += perDay.get(date) ?? 0;
    totals[weekday].days += 1;
  }
  return WEEKDAY_ORDER.map((weekday) => ({
    key: `w-${weekday}`,
    label: labels.days[weekday].slice(0, 3),
    title: labels.days[weekday],
    cents:
      totals[weekday].days > 0
        ? Math.round(totals[weekday].cents / totals[weekday].days)
        : 0,
  }));
}

function buildHours(hourTotals: number[]): Bucket[] {
  let first = DEFAULT_OPEN_HOUR;
  let last = DEFAULT_CLOSE_HOUR;
  for (let hour = 0; hour < DEFAULT_OPEN_HOUR; hour += 1) {
    if (hourTotals[hour] > 0) {
      first = hour;
      break;
    }
  }
  for (let hour = 23; hour > DEFAULT_CLOSE_HOUR; hour -= 1) {
    if (hourTotals[hour] > 0) {
      last = hour;
      break;
    }
  }
  const buckets: Bucket[] = [];
  for (let hour = first; hour <= last; hour += 1) {
    buckets.push({
      key: `h-${hour}`,
      label: hourShort(hour),
      title: `${hourText(hour)} – ${hourText(hour + 1)}`,
      cents: hourTotals[hour],
    });
  }
  return buckets;
}

/** Highest bucket with sales (empty days are skipped so a closed day can't win). */
function bestBucket(buckets: Bucket[]): Bucket | null {
  let best: Bucket | null = null;
  for (const bucket of buckets) {
    if (bucket.cents > 0 && (!best || bucket.cents > best.cents)) best = bucket;
  }
  return best;
}

function lowestBucket(buckets: Bucket[]): Bucket | null {
  let lowest: Bucket | null = null;
  for (const bucket of buckets) {
    if (bucket.cents > 0 && (!lowest || bucket.cents < lowest.cents)) {
      lowest = bucket;
    }
  }
  return lowest;
}

type ProductRow = {
  id: string;
  name: string;
  active: boolean;
  stock: number | string | null;
  cost: number | string | null;
};

function numberOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Loads everything the Monitor page shows: this period's sales + items, the
 * previous period of the same length (for the trend arrows), and the product
 * list (for dead stock).
 */
export async function fetchMonitor(
  supabase: SupabaseClient,
  period: MonitorPeriod,
  labels: Labels,
): Promise<MonitorData> {
  const to = todayPH();
  const from = addDays(to, -(period - 1));
  const span = daysInRange(from, to);
  const prevFrom = addDays(from, -period);

  const [sales, prevSales, prodRes] = await Promise.all([
    fetchSalesBetween(supabase, dayRangePH(from).start, dayRangePH(to).end),
    fetchSalesBetween(
      supabase,
      dayRangePH(prevFrom).start,
      dayRangePH(from).start,
    ),
    supabase
      .from("products")
      .select("id, name, active, stock, cost")
      .order("name"),
  ]);
  if (prodRes.error) throw new Error(prodRes.error.message);

  const [itemsBySale, prevItemsBySale] = await Promise.all([
    fetchItemsBySale(
      supabase,
      sales.map((sale) => sale.id),
    ),
    fetchItemsBySale(
      supabase,
      prevSales.map((sale) => sale.id),
    ),
  ]);

  // ---- sales totals, per day and per hour --------------------------------
  const perDay = new Map<string, number>();
  const hourTotals = new Array<number>(24).fill(0);
  let revenueCents = 0;
  let itemsSold = 0;
  for (const sale of sales) {
    const cents = toCents(sale.total);
    revenueCents += cents;
    itemsSold += sale.item_count;
    const date = datePH(sale.created_at);
    perDay.set(date, (perDay.get(date) ?? 0) + cents);
    hourTotals[hourPH(sale.created_at)] += cents;
  }

  const prevRevenueCents = prevSales.reduce(
    (sum, sale) => sum + toCents(sale.total),
    0,
  );
  const transactions = sales.length;
  const prevTransactions = prevSales.length;
  const avgSaleCents =
    transactions > 0 ? Math.round(revenueCents / transactions) : 0;
  const prevAvgSaleCents =
    prevTransactions > 0
      ? Math.round(prevRevenueCents / prevTransactions)
      : 0;

  // ---- profit (only lines that carry a cost) ------------------------------
  const money = sumLines(itemsBySale);
  const prevMoney = sumLines(prevItemsBySale);
  const profitCents = money.costedLines > 0 ? money.profitCents : null;
  const marginPct =
    money.costedLines > 0
      ? marginOf(money.profitCents, money.costedRevenueCents)
      : null;
  const prevProfitCents =
    prevMoney.costedLines > 0 ? prevMoney.profitCents : null;

  // ---- chart buckets -------------------------------------------------------
  const grain: Grain = span <= 31 ? "day" : span <= 120 ? "week" : "month";
  const buckets = buildChartBuckets(grain, from, to, perDay, labels);
  const weekdays = buildWeekdays(from, span, perDay, labels);
  const hours = buildHours(hourTotals);

  // ---- products ------------------------------------------------------------
  const productMap = new Map<string, { stat: ProductStat; money: ItemMoney }>();
  for (const items of itemsBySale.values()) {
    for (const item of items) {
      const entry = productMap.get(item.product_name) ?? {
        stat: {
          name: item.product_name,
          quantity: 0,
          revenueCents: 0,
          profitCents: null,
          marginPct: null,
        },
        money: emptyMoney(),
      };
      entry.stat.quantity += item.quantity;
      entry.stat.revenueCents += toCents(item.line_total);
      addLine(entry.money, item);
      productMap.set(item.product_name, entry);
    }
  }
  const products: ProductStat[] = [...productMap.values()]
    .map(({ stat, money: productMoney }) => ({
      ...stat,
      profitCents:
        productMoney.costedLines > 0 ? productMoney.profitCents : null,
      marginPct:
        productMoney.costedLines > 0
          ? marginOf(productMoney.profitCents, productMoney.costedRevenueCents)
          : null,
    }))
    .sort(
      (a, b) => b.revenueCents - a.revenueCents || a.name.localeCompare(b.name),
    );
  const bestProfit =
    products
      .filter((p) => p.profitCents !== null && p.profitCents > 0)
      .sort(
        (a, b) =>
          (b.profitCents ?? 0) - (a.profitCents ?? 0) ||
          a.name.localeCompare(b.name),
      )[0] ?? null;

  // ---- dead stock: active items with no sale in the window ---------------
  const soldIds = new Set<string>();
  const soldNames = new Set<string>();
  for (const items of itemsBySale.values()) {
    for (const item of items) {
      if (item.product_id) soldIds.add(item.product_id);
      soldNames.add(item.product_name.trim().toLowerCase());
    }
  }
  const productRows = (prodRes.data ?? []) as ProductRow[];
  const deadRows = productRows
    .filter(
      (p) =>
        p.active &&
        !soldIds.has(p.id) &&
        !soldNames.has(p.name.trim().toLowerCase()),
    )
    .map((p) => {
      const stock = numberOrNull(p.stock);
      const cost = numberOrNull(p.cost);
      return {
        id: p.id,
        name: p.name,
        stock,
        valueCents: stock !== null && cost !== null ? stock * toCents(cost) : 0,
      };
    });
  const deadStockValueCents = deadRows.reduce(
    (sum, row) => sum + row.valueCents,
    0,
  );
  const deadStock: DeadStockItem[] = deadRows
    .sort((a, b) => b.valueCents - a.valueCents || a.name.localeCompare(b.name))
    .map(({ id, name, stock }) => ({ id, name, stock }));

  return {
    period,
    from,
    to,
    days: span,
    totals: {
      revenueCents,
      transactions,
      itemsSold,
      avgSaleCents,
      profitCents,
      marginPct,
      costedLines: money.costedLines,
      unknownCostLines: money.unknownLines,
    },
    trends: {
      revenue: trendOf(revenueCents, prevRevenueCents),
      profit:
        profitCents !== null && prevProfitCents !== null
          ? trendOf(profitCents, prevProfitCents)
          : null,
      transactions: trendOf(transactions, prevTransactions),
      avgSale: trendOf(avgSaleCents, prevAvgSaleCents),
    },
    chart: {
      grain,
      buckets,
      best: bestBucket(buckets),
      lowest: lowestBucket(buckets),
    },
    weekdays,
    bestWeekday: bestBucket(weekdays),
    hours,
    peakHour: bestBucket(hours),
    products,
    bestProfit,
    deadStock,
    deadStockValueCents,
  };
}

