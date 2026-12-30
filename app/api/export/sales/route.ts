import { getDb } from "@/lib/db";
import { csvBlock, toCsv } from "@/lib/csv";
import {
  dailyTotals,
  fetchItemsBySale,
  fetchSalesBetween,
  productTotals,
} from "@/lib/reports";
import {
  datePH,
  dayRangePH,
  daysInRange,
  formatTimePH,
  resolveRange,
} from "@/lib/time";
import { toCents } from "@/lib/money";
import type { SaleItem } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Centavos -> plain "12.50" so spreadsheets can sum the column. */
function money(cents: number): string {
  return (cents / 100).toFixed(2);
}

function csvResponse(filename: string, body: string): Response {
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}

/** Stable alphabetical order for items in the exports. */
function byName(a: SaleItem, b: SaleItem): number {
  return a.product_name.localeCompare(b.product_name);
}

/** "Coke 350ml x2; Skyflakes 1pc x1" — product names, not bare ids. */
function itemsText(items: SaleItem[]): string {
  return [...items]
    .sort(byName)
    .map((item) => `${item.product_name} x${item.quantity}`)
    .join("; ");
}

/**
 * CSV export for the Halig-i reports, for one day or any date range.
 *
 *   GET /api/export/sales?date=YYYY-MM-DD&kind=summary
 *   GET /api/export/sales?from=YYYY-MM-DD&to=YYYY-MM-DD&kind=summary
 *
 * `date` is the single-day shortcut; `from`/`to` are inclusive Philippine
 * days (missing dates default to today, reversed ranges are swapped).
 *
 * The summary file is four blocks separated by blank lines, aggregates first
 * so a whole-year export is readable without scrolling past every sale:
 *   1. per-day totals   date,transactions,items_sold,total_sales,total_cash,
 *                       total_change (single day: always one row; range: one
 *                       row per day with sales, oldest first)
 *   2. range totals     from,to,days,transactions,items_sold,total_sales,
 *                       total_cash,total_change (only for multi-day ranges)
 *   3. products sold    product_name,quantity,total_sales (A-Z by name)
 *   4. transactions     sale_id,date,time,status,item_count,items,total,cash,
 *                       change — `items` lists the product names sold, e.g.
 *                       "Coke 350ml x2; Skyflakes 1pc x1"
 *
 * And `kind=items` is the same one-row-per-item sheet for the same range:
 *   sale_id,date,time,status,product_id,product_name,unit_price,quantity,
 *   line_total
 *
 * Amounts are plain numbers (no ₱ sign) and the file starts with a UTF-8 BOM
 * so Excel shows Cebuano names correctly. Like the reports page, no PIN is
 * needed (the whole app is server-side with the service-role key).
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const { from, to } = resolveRange({
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
      date: url.searchParams.get("date"),
    });
    const kind = url.searchParams.get("kind") === "items" ? "items" : "summary";
    const singleDay = from === to;
    const fileDate = singleDay ? from : `${from}_to_${to}`;

    const supabase = await getDb();
    const sales = await fetchSalesBetween(
      supabase,
      dayRangePH(from).start,
      dayRangePH(to).end,
    );
    // Both sheets need the sold items: the items sheet as rows, the summary
    // sheet for the product-name column and the per-product block.
    const itemsBySale = await fetchItemsBySale(
      supabase,
      sales.map((s) => s.id),
    );

    if (kind === "items") {
      const rows: unknown[][] = [];
      for (const sale of sales) {
        const items = [...(itemsBySale.get(sale.id) ?? [])].sort(byName);
        for (const item of items) {
          rows.push([
            sale.id,
            datePH(sale.created_at),
            formatTimePH(sale.created_at),
            sale.status,
            item.product_id ?? "",
            item.product_name,
            money(toCents(item.unit_price)),
            item.quantity,
            money(toCents(item.line_total)),
          ]);
        }
      }

      const csv = toCsv(
        [
          "sale_id",
          "date",
          "time",
          "status",
          "product_id",
          "product_name",
          "unit_price",
          "quantity",
          "line_total",
        ],
        rows,
      );
      return csvResponse(`qwertypos-sale-items-${fileDate}.csv`, csv);
    }

    const totalCents = sales.reduce((sum, s) => sum + toCents(s.total), 0);
    const cashCents = sales.reduce((sum, s) => sum + toCents(s.cash), 0);
    const changeCents = sales.reduce((sum, s) => sum + toCents(s.change), 0);
    const itemsSold = sales.reduce((sum, s) => sum + s.item_count, 0);

    // Block 1: per-day totals. A single-day export always has exactly one row
    // (zeros when nothing sold), matching the old day-totals block.
    const dayRows: unknown[][] = singleDay
      ? [
          [
            from,
            sales.length,
            itemsSold,
            money(totalCents),
            money(cashCents),
            money(changeCents),
          ],
        ]
      : dailyTotals(sales).map((d) => [
          d.date,
          d.transactions,
          d.itemsSold,
          money(d.totalCents),
          money(d.cashCents),
          money(d.changeCents),
        ]);

    // Block 3: which products sold, by name, across the whole selection.
    const productRows: unknown[][] = productTotals(itemsBySale).map((p) => [
      p.product_name,
      p.quantity,
      money(p.totalCents),
    ]);

    // Block 4: the transactions themselves, each with its product names.
    const saleRows: unknown[][] = sales.map((sale) => [
      sale.id,
      datePH(sale.created_at),
      formatTimePH(sale.created_at),
      sale.status,
      sale.item_count,
      itemsText(itemsBySale.get(sale.id) ?? []),
      money(toCents(sale.total)),
      money(toCents(sale.cash)),
      money(toCents(sale.change)),
    ]);

    const blocks = [
      csvBlock(
        [
          "date",
          "transactions",
          "items_sold",
          "total_sales",
          "total_cash",
          "total_change",
        ],
        dayRows,
      ),
    ];
    if (!singleDay) {
      blocks.push(
        csvBlock(
          [
            "from",
            "to",
            "days",
            "transactions",
            "items_sold",
            "total_sales",
            "total_cash",
            "total_change",
          ],
          [
            [
              from,
              to,
              daysInRange(from, to),
              sales.length,
              itemsSold,
              money(totalCents),
              money(cashCents),
              money(changeCents),
            ],
          ],
        ),
      );
    }
    blocks.push(
      csvBlock(["product_name", "quantity", "total_sales"], productRows),
      csvBlock(
        [
          "sale_id",
          "date",
          "time",
          "status",
          "item_count",
          "items",
          "total",
          "cash",
          "change",
        ],
        saleRows,
      ),
    );

    const csv = `\uFEFF${blocks.join("\r\n")}`;
    return csvResponse(`qwertypos-sales-summary-${fileDate}.csv`, csv);
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown error";
    return new Response(`Export failed: ${message}`, {
      status: 500,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }
}

