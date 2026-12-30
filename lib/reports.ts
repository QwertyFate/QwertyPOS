import type { SupabaseClient } from "@supabase/supabase-js";
import { toCents } from "./money";
import { datePH } from "./time";
import type { Sale, SaleItem } from "./types";

/**
 * Shared data loading + aggregation for the Halig-i page and the CSV exports
 * (`app/admin/reports` and `app/api/export/sales`), so both always show the
 * same numbers for the same date range.
 */

/** PostgREST returns at most 1000 rows per request; page past that. */
const PAGE = 1000;
/** UUIDs are long — keep `.in("sale_id", …)` URLs comfortably short. */
const IDS_PER_QUERY = 50;

const SALE_COLUMNS = "id, created_at, total, cash, change, item_count, status";
const ITEM_COLUMNS =
  "id, sale_id, product_id, product_name, unit_price, unit_cost, quantity, line_total";

type RawSale = Omit<Sale, "total" | "cash" | "change"> & {
  total: number | string;
  cash: number | string;
  change: number | string;
};

type RawItem = Omit<SaleItem, "unit_price" | "unit_cost" | "line_total"> & {
  sale_id: string;
  unit_price: number | string;
  unit_cost: number | string | null;
  line_total: number | string;
};

/**
 * All sales with `start <= created_at < end` (UTC timestamps from
 * `dayRangePH`). `newestFirst` is for the reports page; exports want the
 * default oldest-first order. Pages through 1000-row batches so a whole year
 * comes back complete.
 */
export async function fetchSalesBetween(
  supabase: SupabaseClient,
  start: string,
  end: string,
  newestFirst = false,
): Promise<Sale[]> {
  const ascending = !newestFirst;
  const sales: Sale[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const res = await supabase
      .from("sales")
      .select(SALE_COLUMNS)
      .gte("created_at", start)
      .lt("created_at", end)
      .order("created_at", { ascending })
      .order("id", { ascending })
      .range(offset, offset + PAGE - 1);
    if (res.error) throw new Error(res.error.message);
    const batch = (res.data ?? []) as RawSale[];
    for (const raw of batch) {
      sales.push({
        ...raw,
        total: Number(raw.total),
        cash: Number(raw.cash),
        change: Number(raw.change),
      });
    }
    if (batch.length < PAGE) break;
  }
  return sales;
}

/** Sold items grouped by sale id (batched + paged, same 1000-row cap). */
export async function fetchItemsBySale(
  supabase: SupabaseClient,
  saleIds: string[],
): Promise<Map<string, SaleItem[]>> {
  const bySale = new Map<string, SaleItem[]>();
  for (let i = 0; i < saleIds.length; i += IDS_PER_QUERY) {
    const ids = saleIds.slice(i, i + IDS_PER_QUERY);
    for (let offset = 0; ; offset += PAGE) {
      const res = await supabase
        .from("sale_items")
        .select(ITEM_COLUMNS)
        .in("sale_id", ids)
        .order("id", { ascending: true })
        .range(offset, offset + PAGE - 1);
      if (res.error) throw new Error(res.error.message);
      const batch = (res.data ?? []) as RawItem[];
      for (const raw of batch) {
        const item: SaleItem = {
          id: raw.id,
          product_id: raw.product_id,
          product_name: raw.product_name,
          unit_price: Number(raw.unit_price),
          unit_cost: raw.unit_cost === null || raw.unit_cost === undefined ? null : Number(raw.unit_cost),
          quantity: raw.quantity,
          line_total: Number(raw.line_total),
        };
        const list = bySale.get(raw.sale_id) ?? [];
        list.push(item);
        bySale.set(raw.sale_id, list);
      }
      if (batch.length < PAGE) break;
    }
  }
  return bySale;
}

export type DayTotal = {
  /** YYYY-MM-DD in Philippine time. */
  date: string;
  transactions: number;
  itemsSold: number;
  totalCents: number;
  cashCents: number;
  changeCents: number;
};

/** Per-day totals in ascending date order, only for days with sales. */
export function dailyTotals(sales: Sale[]): DayTotal[] {
  const days = new Map<string, DayTotal>();
  for (const sale of sales) {
    const date = datePH(sale.created_at);
    const day = days.get(date) ?? {
      date,
      transactions: 0,
      itemsSold: 0,
      totalCents: 0,
      cashCents: 0,
      changeCents: 0,
    };
    day.transactions += 1;
    day.itemsSold += sale.item_count;
    day.totalCents += toCents(sale.total);
    day.cashCents += toCents(sale.cash);
    day.changeCents += toCents(sale.change);
    days.set(date, day);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export type ProductTotal = {
  product_name: string;
  quantity: number;
  totalCents: number;
};

/** Quantity + sales per product name for the whole selection, A–Z by name. */
export function productTotals(
  itemsBySale: Map<string, SaleItem[]>,
): ProductTotal[] {
  const totals = new Map<string, ProductTotal>();
  for (const items of itemsBySale.values()) {
    for (const item of items) {
      const row = totals.get(item.product_name) ?? {
        product_name: item.product_name,
        quantity: 0,
        totalCents: 0,
      };
      row.quantity += item.quantity;
      row.totalCents += toCents(item.line_total);
      totals.set(item.product_name, row);
    }
  }
  return [...totals.values()].sort((a, b) =>
    a.product_name.localeCompare(b.product_name),
  );
}
