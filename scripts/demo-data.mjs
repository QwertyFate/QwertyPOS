// In-memory demo data + query helpers for `npm run dev:demo`.
// Mirrors supabase/migrations/0001_init.sql + 0002_cost.sql (schema +
// create_sale) so the app can run locally with NO Supabase project at all.
// Data resets on restart.

const C1 = "11111111-1111-4111-8111-111111111111";
const C2 = "22222222-2222-4222-8222-222222222222";
const C3 = "33333333-3333-4333-8333-333333333333";
const P1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const P2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const P3 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
const P4 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";
const P5 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5";
const P6 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6";
const P7 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7";
const P8 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8";
const P9 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9";
const P10 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaab0";
const S1 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const S2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
const S3 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3";

const now = Date.now();
const todayStr = new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
const phStart = Date.parse(`${todayStr}T00:00:00+08:00`);
const iso = (ms) => new Date(ms).toISOString();
const todayAt = (h, m = 0) => iso(phStart + h * 3600_000 + m * 60_000);
const yesterdayAt = (h, m = 0) => iso(phStart - 24 * 3600_000 + h * 3600_000 + m * 60_000);
const t3 = iso(now - 3 * 86400_000);
const prod = (id, name, price, category_id, active = true, stock = null, cost = null) => ({
  id, name, price, category_id, active, stock, cost, sort_order: 0, created_at: t3, updated_at: t3,
});
const cat = (id, name, sort_order) => ({ id, name, sort_order, created_at: t3 });

export const db = {
  settings: [
    // scrypt hash of PIN "1234" (same hash as in the migration's default).
    { key: "admin_pin_hash", value: "scrypt:5b7c4bc405c6a4e161651328849c9fab:5fb6f324f7ec2d916d9fb00e47ecb8e35a77d199b6666a4c7aee8d13eb2f05cc" },
    { key: "admin_pin_is_default", value: "true" },
    { key: "store_name", value: "QwertyPOS" },
    { key: "language", value: "ceb" },
    { key: "staff_pin_enabled", value: "false" },
  ],
  categories: [cat(C1, "Ilmnon", 1), cat(C2, "Snacks", 2), cat(C3, "Suplay sa Balay", 3)],
  products: [
    // Last arg = cost ("Puhunan"); NULL = not set. Ice Candy deliberately has
    // no cost so the Monitor shows the "some items have no cost" hint, and
    // Royal / Nature's Spring / Safeguard are never sold so they appear under
    // "Wala'y halig-i" (dead stock).
    prod(P1, "Coke 350ml", 25, C1, true, 24, 21),
    prod(P2, "Royal 350ml", 22, C1, true, 12, 18.5),
    prod(P3, "Nature's Spring 500ml", 15, C1, true, 40, 11),
    prod(P4, "Skyflakes 1pc", 12.5, C2, true, 4, 10),
    prod(P5, "Piattos 40g", 17, C2, true, 8, 14),
    prod(P6, "Lucky Me Pancit Canton", 15, C2, true, 15, 12.5),
    prod(P7, "Tide Bar 60g", 18, C3, true, 3, 15),
    prod(P8, "Safeguard 55g", 32, C3, true, 6, 26),
    prod(P9, "Ice Candy", 10, null, true, null),
    prod(P10, "Kandila (daan)", 8, C3, false, 2, 6.5),
  ],
  sales: [
    { id: S1, created_at: todayAt(10, 15), total: 79.5, cash: 100, change: 20.5, item_count: 4, status: "completed" },
    { id: S2, created_at: todayAt(9, 5), total: 25, cash: 25, change: 0, item_count: 2, status: "completed" },
    { id: S3, created_at: yesterdayAt(15, 30), total: 36, cash: 50, change: 14, item_count: 2, status: "completed" },
  ],
  sale_items: [],
  audit_logs: [],
};

const li = (n, sale_id, product_id, product_name, unit_price, quantity, unit_cost = null) => ({
  id: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`,
  sale_id,
  product_id,
  product_name,
  unit_price,
  unit_cost,
  quantity,
  line_total: Math.round(unit_price * quantity * 100) / 100,
});

// unit_cost = the product's cost when the sale happened (Ice Candy has none).
db.sale_items.push(
  li(1, S1, P1, "Coke 350ml", 25, 2, 21),
  li(2, S1, P4, "Skyflakes 1pc", 12.5, 1, 10),
  li(3, S1, P5, "Piattos 40g", 17, 1, 14),
  li(4, S2, P6, "Lucky Me Pancit Canton", 15, 1, 12.5),
  li(5, S2, P9, "Ice Candy", 10, 1, null),
  li(6, S3, P7, "Tide Bar 60g", 18, 2, 15),
);

export const peso = (n) =>
  "₱" + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const saleAudit = (id, created_at, saleId, total, cash, change, count) => ({
  id,
  created_at,
  actor: "Staff",
  action: "sale.created",
  entity: "sale",
  entity_id: saleId,
  summary: `Halig-i: ${peso(total)} (Kwarta ${peso(cash)}, Sukli ${peso(change)}, ${count} ka item)`,
  details: { total, cash, change, item_count: count },
});

db.audit_logs.push(
  { id: 1, created_at: iso(now - 3 * 86400_000), actor: "Admin", action: "category.created", entity: "category", entity_id: C3, summary: "Dugang klase: Suplay sa Balay", details: { id: C3, name: "Suplay sa Balay" } },
  { id: 2, created_at: iso(now - 2 * 3600_000), actor: "Admin", action: "product.updated", entity: "product", entity_id: P1, summary: "Usab baligya: Coke 350ml — Presyo ₱24.00 → ₱25.00", details: { old: { name: "Coke 350ml", price: 24, category_id: C1, active: true }, new: { name: "Coke 350ml", price: 25, category_id: C1, active: true } } },
  saleAudit(3, yesterdayAt(15, 30), S3, 36, 50, 14, 2),
  saleAudit(4, todayAt(9, 5), S2, 25, 25, 0, 2),
  saleAudit(5, todayAt(10, 15), S1, 79.5, 100, 20.5, 4),
  { id: 6, created_at: iso(now - 5 * 60_000), actor: "Admin", action: "admin.login", entity: null, entity_id: null, summary: "Misulod ang Admin", details: null },
);

let nextAuditId = 7;
let nextSaleId = 4;

export function nextAudit() {
  return nextAuditId++;
}

export function nextSale() {
  return `cccccccc-cccc-4ccc-8ccc-ccccccccccc${nextSaleId++}`;
}

function cmp(a, b) {
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && String(a).trim() !== "" && String(b).trim() !== "") return na - nb;
  const da = Date.parse(a);
  const dbv = Date.parse(b);
  if (!Number.isNaN(da) && !Number.isNaN(dbv) && String(a).includes("T")) return da - dbv;
  return String(a).localeCompare(String(b));
}

/** PostgREST-ish filter support: eq, neq, gt, gte, lt, lte, in.(...), like. */
export function applyFilters(rows, params) {
  let out = rows;
  for (const [k, v] of params.entries()) {
    if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(k)) continue;
    if (v.startsWith("eq.")) out = out.filter((r) => String(r[k]) === v.slice(3));
    else if (v.startsWith("neq.")) out = out.filter((r) => String(r[k]) !== v.slice(4));
    else if (v.startsWith("gte.")) out = out.filter((r) => cmp(r[k], v.slice(4)) >= 0);
    else if (v.startsWith("lte.")) out = out.filter((r) => cmp(r[k], v.slice(4)) <= 0);
    else if (v.startsWith("gt.")) out = out.filter((r) => cmp(r[k], v.slice(3)) > 0);
    else if (v.startsWith("lt.")) out = out.filter((r) => cmp(r[k], v.slice(3)) < 0);
    else if (v.startsWith("in.(")) {
      const set = v.slice(4, -1).split(",").map((s) => s.replace(/^"|"$/g, ""));
      out = out.filter((r) => set.includes(String(r[k])));
    } else if (v.startsWith("like.")) {
      const pat = v.slice(5).replace(/%/g, "");
      out = out.filter((r) => String(r[k]).includes(pat));
    }
  }
  return out;
}

export function applyOrder(rows, orderParam) {
  if (!orderParam) return rows;
  const parts = orderParam.split(",").map((o) => {
    const [col, dir] = o.split(".");
    return { col, desc: dir === "desc" };
  });
  return [...rows].sort((a, b) => {
    for (const p of parts) {
      const c = cmp(a[p.col], b[p.col]);
      if (c !== 0) return p.desc ? -c : c;
    }
    return 0;
  });
}

/** Mirrors public.create_sale(p_items, p_cash): re-reads prices, writes sale + items + audit. */
export function handleCreateSale(body) {
  const items = body?.p_items;
  const cashCents = Math.round(Number(body?.p_cash) * 100);
  if (!Array.isArray(items) || items.length === 0) return { error: "EMPTY_CART" };
  if (!Number.isFinite(cashCents) || cashCents < 0) return { error: "INSUFFICIENT_CASH" };

  let totalCents = 0;
  let count = 0;
  const lines = [];
  const needed = new Map();
  for (const item of items) {
    const qty = Math.trunc(Number(item?.quantity));
    if (!qty || qty <= 0 || qty > 10000) return { error: "BAD_QUANTITY" };
    const product = db.products.find((p) => p.id === item?.product_id && p.active === true);
    if (!product) return { error: "PRODUCT_NOT_FOUND" };
    // Tracked stock (null = walay limit) is checked here and taken below,
    // only once every check has passed — like the Postgres transaction.
    const take = (needed.get(product.id) ?? 0) + qty;
    needed.set(product.id, take);
    if (product.stock !== null && product.stock !== undefined && take > Number(product.stock)) {
      return { error: `INSUFFICIENT_STOCK:${product.name}` };
    }
    const priceCents = Math.round(Number(product.price) * 100);
    const lineCents = priceCents * qty;
    lines.push({
      product_id: product.id,
      product_name: product.name,
      unit_price: priceCents / 100,
      // Snapshot the cost like 0002_cost.sql does; null = no cost set.
      unit_cost: product.cost ?? null,
      quantity: qty,
      line_total: lineCents / 100,
    });
    totalCents += lineCents;
    count += qty;
  }
  if (cashCents < totalCents) return { error: "INSUFFICIENT_CASH" };

  for (const [productId, qty] of needed) {
    const product = db.products.find((p) => p.id === productId);
    if (product && product.stock !== null && product.stock !== undefined) {
      product.stock -= qty;
      product.updated_at = new Date().toISOString();
    }
  }

  const total = totalCents / 100;
  const cash = cashCents / 100;
  const change = (cashCents - totalCents) / 100;
  const saleId = nextSale();
  const createdAt = new Date().toISOString();

  db.sales.push({ id: saleId, created_at: createdAt, total, cash, change, item_count: count, status: "completed" });
  for (const [i, l] of lines.entries()) {
    db.sale_items.push({ id: `${saleId}-${i}`, sale_id: saleId, ...l });
  }
  db.audit_logs.push({
    id: nextAuditId++,
    created_at: createdAt,
    actor: "Staff",
    action: "sale.created",
    entity: "sale",
    entity_id: saleId,
    summary: `Halig-i: ${peso(total)} (Kwarta ${peso(cash)}, Sukli ${peso(change)}, ${count} ka item)`,
    details: { total, cash, change, item_count: count, items: lines },
  });

  return { sale_id: saleId, total, cash, change, item_count: count };
}

/** Mirrors public.adjust_stock(p_product_id, p_delta): restock / correction. */
export function handleAdjustStock(body) {
  const delta = Math.trunc(Number(body?.p_delta));
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 100000) return { error: "BAD_QUANTITY" };
  const product = db.products.find((p) => p.id === body?.p_product_id);
  if (!product) return { error: "PRODUCT_NOT_FOUND" };
  if (product.stock === null || product.stock === undefined) return { error: "STOCK_NOT_TRACKED" };
  if (product.stock + delta < 0) return { error: `INSUFFICIENT_STOCK:${product.name}` };
  product.stock += delta;
  product.updated_at = new Date().toISOString();
  return product.stock;
}


