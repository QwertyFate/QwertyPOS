# QwertyPOS

A tablet-friendly, Cebuano-first point of sale for a sari-sari store.
Next.js (App Router) + TypeScript + Tailwind CSS + Supabase (Postgres).

- **POS (`/`)** — big search box, category chips with counts, grouped item
  grid, persistent basket, cash + change calculator ("Kwarta" / "SUKLI"),
  and stock badges for tracked items. Open by default for fast taps on a
  tablet; an optional POS PIN (Admin → Setting) can require a staff PIN
  before selling.
- **Admin (`/admin`)** — PIN protected. Business monitor ("Monitor": sales
  trend charts, profit + margin, top sellers, dead stock), edit mode
  (categories + items, price, cost/"Puhunan"), inventory ("Imbentaryo":
  stock levels, restock/correction, low + out alerts), audit log
  ("Kasaysayan"), sales reports ("Halig-i", no PIN needed to view, with CSV
  export), and settings (language, POS PIN, admin PIN, store name).
- **Two languages** — every string lives in `lib/labels.ts`: Cebuano (default)
  and English. Switch in Admin → Setting → Pinulongan; it applies to the POS
  and the Admin panel right away.
- **Add to home screen (PWA)** — install it like a real app: `app/manifest.ts`
  (`/manifest.webmanifest`) + `public/icons/*` + `app/apple-icon.png` let a
  phone/tablet put QwertyPOS on the home screen with the ₱ tile icon, and it
  opens **full-screen, no browser bar** (`display: "standalone"`), starting at
  the POS (`/`); long-press the icon for **Admin** / **Halig-i** shortcuts.
  Android Chrome: menu → **Install app** (or Add to Home screen). iPhone/iPad
  Safari: **Share → Add to Home Screen**. Works on any HTTPS host (Vercel
  included) with no extra settings. There is no service worker — every screen
  reads/writes Supabase live, so the icon needs a connection. Icons are
  regenerated with `npm run icons` (`scripts/make-icons.mjs`, no dependencies).

> Supabase is locked down: all tables have RLS enabled with **no** policies,
> and the app talks to it only from the server with the **service_role** key.
> Never expose that key to the browser.

## Quick start — no setup

```bash
npm install
npm run dev:demo   # http://localhost:3000 — built-in demo database
```

`dev:demo` starts a tiny in-memory stand-in for Supabase (`scripts/`) with
sample items, sales and a real audit trail, so the whole app works offline
with **no `.env.local` and no Supabase project**. Demo admin PIN: **1234**,
demo master PIN: **987654** ("Forgot PIN?" on the gate). The optional POS PIN
starts off (set one in Admin → Setting → PIN sa POS). Demo data resets every
time you restart it.

## Run with Supabase

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Where to find it |
| --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → `service_role` secret |
| `SUPABASE_DB_URL` | Supabase → **Connect** → *Session pooler* → copy the string, swap in your DB password (optional, but this is what lets the app build its own tables) |
| `AUTH_SECRET` | Any long random string, e.g. `openssl rand -hex 32` (optional in local dev) |
| `MASTER_PIN` | Optional — your own digits (4+, 6+ recommended); the break-glass master lock that opens Admin + POS and replaces a forgotten PIN (optional in local dev) |

### The schema builds itself

With `SUPABASE_DB_URL` set you do **not** have to touch the Supabase SQL
editor. On the first request after `npm run dev`, QwertyPOS probes for the
`settings` table; if the project is empty it connects over `SUPABASE_DB_URL`,
replays every file in `supabase/migrations/` in one transaction (with an
advisory lock, so two cold instances can't race) and tells PostgREST to
reload its schema cache. That creates:

- tables `settings`, `categories`, `products`, `sales`, `sale_items`,
  `audit_logs` + indexes (including `products.stock` for inventory and
  `products.cost` for profit),
- the atomic `create_sale(p_items, p_cash)` function (re-checks prices
  server-side, decrements tracked stock, snapshots price + cost, writes sale
  + items + audit entry in one transaction) and `adjust_stock(p_product_id,
  p_delta)` for restock / corrections,
- full RLS lockdown (service_role only) and default settings (PIN `1234`).

It also runs when the tables exist but the service-role key cannot read them
(`permission denied` — the tables were created over a direct connection and
never granted to `service_role`); replaying the file is idempotent and fixes
the grants. It also runs when a column added later is missing (for example
`products.stock` or `products.cost` on a project bootstrapped by an older
version): the probe notices and replays the files, which add the columns and
replace `create_sale` / add `adjust_stock`. Otherwise it only runs when the tables
are missing, and every statement is idempotent, so restarts and redeploys are
no-ops. The connection is always TLS and skips chain verification by default
(libpq `sslmode=require`), because Supabase's
pooler serves its own certificate chain; add `?sslmode=verify-full` to the URL
to enforce strict verification, or `?sslmode=disable` for a local Postgres
without TLS. `/api/health` reports
`schema: "created"` from the server process that built (or upgraded) the
schema and `schema: "ok"` once a fresh process probes it.

*No `SUPABASE_DB_URL`?* Then paste the files in `supabase/migrations/` (in
order: `0001_init.sql`, then `0002_cost.sql`) into Supabase → **SQL Editor**
once (the app tells you when they're missing).
*(Optional)* `supabase/seed.sql` adds starter categories and items — edit or
delete them later in Admin → Usba.

```bash
npm run dev     # http://localhost:3000
npm run build   # production build
npm start       # production server
```

- **Default admin PIN: `1234`** — change it right away in
  Admin → Setting. The dashboard shows a warning while it is still default.
- Sales: add items to the basket, tap **BAYAD**, type/choose the cash
  ("Kwarta"), tap **OO, BAYAD**. The change ("SUKLI") is calculated for you.

## How it works

```
app/
  page.tsx               POS (server) → pos-client.tsx + pos-cart.tsx, or
                         staff-gate.tsx while the POS PIN is locked
  manifest.ts            web app manifest (/manifest.webmanifest) for
                         add-to-home-screen installs
  icon.png               favicon (generated by npm run icons)
  apple-icon.png         iOS home-screen icon (generated by npm run icons)
  i18n-provider.tsx      client labels context (language from the root layout)
  pin-pad.tsx            shared keypad for the admin + staff PIN gates
  master-gate.tsx        master lock panel ("Forgot PIN?") for both gates
  actions/pos.ts         completeSale → supabase.rpc("create_sale")
  actions/admin.ts       login/logout (admin + staff + master), PINs, language, store name
  actions/categories.ts  category CRUD (admin only)
  actions/products.ts    product CRUD + adjustStock (admin only)
  api/health/route.ts    deploy check (env vars + DB reachable + schema state)
  api/export/sales/      CSVs for a day or date range: ?kind=summary|items
  admin/
    page.tsx             PIN gate or dashboard tiles
    monitor/             "Monitor": sales charts, profit, top sellers, dead stock
    edit/                "Usba": tabs for items + categories, modals
    inventory/           "Imbentaryo": stock levels, restock, alerts
    reports/             "Halig-i": date-range totals, products sold,
                         per-day breakdown, sale list, CSV export
    audit/               "Kasaysayan": filterable, paginated audit log
    settings/            language, POS PIN, store name, change admin PIN
lib/
  labels.ts              every UI string: Cebuano + English dictionaries
  i18n.ts                server helper: getLang() / getLabels()
  inventory.ts           stock state helpers (ok/low/out/untracked)
  monitor.ts             Monitor data: chart buckets, trends, profit, dead stock
  reports.ts             shared sales-range queries (paged), per-day +
                         per-product totals for reports + exports
  csv.ts                 CSV escaping + UTF-8 BOM + formula guard
  money.ts               centavo-based math + ₱ formatting
  time.ts                Asia/Manila day ranges + localized dates
  auth.ts                scrypt PIN hashes, admin + staff session cookies,
                         login throttles
  audit.ts               audit_logs writer (Admin actions)
  db.ts                  getDb() — client, after making sure the schema exists
  schema.ts              auto-bootstrap: replays supabase/migrations on an
                         empty project via SUPABASE_DB_URL
  supabase/server.ts     service-role client (server only)
  types.ts               row + action result types
supabase/
  migrations/0001_init.sql
  migrations/0002_cost.sql   optional item cost + cost snapshot on sale items
  seed.sql
public/icons/            home-screen icons: 192/512 "any" + maskable
scripts/
  dev-demo.mjs           `npm run dev:demo` runner (mock + next dev)
  demo-server.mjs        tiny PostgREST stand-in (local demos only)
  demo-data.mjs          sample items / sales / audit for the demo
  make-icons.mjs         `npm run icons`: draws the PNG icons, no dependencies
```

### Behaviour notes

- `sales` / `sale_items` keep **name + price + cost snapshots**, so editing
  or deleting an item never changes past sales, reports or profit.
- The client sends only `{ product_id, quantity }` and `cash`; the
  `create_sale` function reads current prices from `products`, rejects
  inactive/missing items, requires `cash >= total` and rounds with
  Postgres `numeric`.
- Deactivating an item ("Aktibo" off) hides it from the POS without
  deleting it; deleting is also available but asks for confirmation.
- A category with items cannot be deleted (clear Cebuano error shows how
  many items are inside).
- **Inventory / stock**: `products.stock` is a number when the item is
  tracked, or empty (`NULL`, shown as "Wala'y limit") when it is not. Toggle
  it in Admin → Usba ("Bantayan ang stock"). A tracked item's stock is
  decremented inside `create_sale` under a row lock, so selling more than is
  on hand is rejected (`INSUFFICIENT_STOCK` — the POS shows the item name and
  refreshes) and two tills cannot oversell the last piece. `0` = "Wala na"
  (out of stock, disabled on the POS), `1..5` = "Hapit na" (low). Admin →
  Imbentaryo adjusts stock by −1 / +1 / +10 through the atomic
  `adjust_stock` RPC (never below zero); every change is audited.
- **Cost / profit ("Puhunan")**: `products.cost` is the optional buy price per
  item, filled in under Admin → Usba (the modal previews "Ganansya: ₱5.00
  (25%)" while you type). `sale_items.unit_cost` snapshots it inside
  `create_sale`, exactly like `unit_price`, so a later cost change only
  affects new sales. Sales of items without a cost keep `NULL` and are shown
  as "no cost" rather than as zero profit. Cost changes are audited
  (`Puhunan ₱21.00 → ₱22.50` in the product summary).
- **CSV export** (Admin → Halig-i, for the selected day **or any date
  range**, no PIN needed):
  - Date params: `?date=YYYY-MM-DD` (single day) or `?from=YYYY-MM-DD&
    to=YYYY-MM-DD` (inclusive PH days, e.g. a whole year). Missing dates
    default to today and reversed ranges are swapped. Files are named
    `qwertypos-…-<date>.csv` for one day and `…-<from>_to_<to>.csv` for a
    range.
  - `GET /api/export/sales?from=…&to=…&kind=summary` →
    `qwertypos-sales-summary-…csv`, four blocks separated by blank lines,
    aggregates first so a yearly file is readable without scrolling through
    every sale:
    1. per-day totals `date,transactions,items_sold,total_sales,total_cash,
       total_change` — one row per day with sales, oldest first (a single-day
       export always has exactly one row, zeros when nothing sold);
    2. range totals `from,to,days,transactions,items_sold,total_sales,
       total_cash,total_change` — only for multi-day ranges;
    3. products sold `product_name,quantity,total_sales`, A–Z by name;
    4. transactions `sale_id,date,time,status,item_count,items,total,cash,
       change` — `items` lists the product names sold, e.g.
       `Coke 350ml x2; Skyflakes 1pc x1`.
  - `GET /api/export/sales?from=…&to=…&kind=items` →
    `qwertypos-sale-items-…csv`: one row per item sold, grouped by
    transaction in time order (`sale_id,date,time,status,product_id,
    product_name,unit_price,quantity,line_total`).
  Amounts are plain numbers (no ₱ sign) so spreadsheets can sum them; files
  start with a UTF-8 BOM, use CRLF, and text cells are protected against
  spreadsheet formulas. Queries page through PostgREST's 1000-row limit, so
  a whole-year export is complete rather than silently truncated.
- **Halig-i page** (`/admin/reports?from=…&to=…`, or `?date=…` for one day):
  pick any "Gikan sa petsa" / "Hangtod sa petsa" range and press "Kita".
  Totals are for the whole range; below them are the products sold, a
  per-day breakdown (multi-day only) and the sale cards (the newest 100 —
  the CSV export has all of them). "Mas daan" / "Mas bag-o" shift the whole
  window by its own length, so a single day steps by a day and a month view
  steps by a month. Day boundaries use Philippine time (UTC+8).
- **Monitor page** (`/admin/monitor?p=7|30|90|365`, default 30 days): a
  rolling window ending today, built from the same `lib/reports.ts` queries
  as Halig-i, so the numbers always match. Tiles show total sales, profit +
  margin, transactions + average per sale, and items sold, each with a
  ▲/▼ % change against the previous window of the same length (hidden when
  there is no baseline). Charts (dependency-free CSS bars, each with a
  tooltip): sales per day (per week for 90 days, per month for a year) with
  best/lowest bucket, sales by weekday (average per day, Monday first), and
  peak hours (5 AM–9 PM plus any hour with sales). Below them: top sellers by
  revenue with profit and a margin badge (≥20% good, 10–20% OK, <10% thin),
  and "Wala'y halig-i" — active items with stock but zero sales in the window
  (with the ₱ value of that unsold stock when costs are set). Profit only
  counts lines that carry a cost, and the page links to Usba to fill in the
  missing ones.
- **Language**: `settings.language` is `ceb` (Cebuano, default) or `en`. The
  root layout reads it (falling back to Cebuano if the database is down) and
  gives it to every client component through `app/i18n-provider.tsx`; server
  pages and actions call `getLabels()`. Changing it is audited as
  `setting.updated` (`language`). Audit summaries already written stay in the
  language they were recorded in (they are history, not UI).
- **POS PIN (optional)**: off by default. In Admin → Setting → PIN sa POS
  you can save a 4–8 digit staff PIN, then switch the gate on/off without
  discarding it. While on *and* a PIN hash exists, `/` asks for the staff PIN
  (`ssp_staff` cookie, 12 hours) — if the switch is on but no hash is saved
  the till stays open, so a half-configured state can never lock the store
  out. `completeSale` re-checks the staff session server-side, the POS header
  shows a lock button while the gate is on, and wrong PINs use their own
  5-tries → 15 s throttle. Audited: `staff.login`, `staff.login_failed`,
  `pin.staff_changed`, and the on/off toggle as `setting.updated`.
  The admin panel keeps its own separate 8-hour `ssp_admin` session; the two
  cookies are signed with different scopes so one cannot stand in for the
  other.
- **Master lock (optional, `MASTER_PIN`)**: the break-glass key for a
  forgotten PIN. It is an env var only (digits, 4+), never stored in the
  database, so a lost Admin PIN, a wiped `settings` row or a reset database
  can never lock the owner out. When it is set, both gates show
  "Nakalimot sa PIN?" → the master panel: enter the master PIN to unlock
  **Admin + POS** at once; on the Admin gate you can also type a new Admin PIN
  (optional) and it replaces the forgotten one in the same step. It runs on
  its own 5-tries → 15 s throttle and still works while the admin keypad is
  locked out; the POS PIN is replaced afterwards in Admin → Setting (the
  master opens Admin too). Audited: `admin.login_master`,
  `admin.login_master_failed`, `pin.reset`. Leave `MASTER_PIN` empty to hide
  the recovery button; `/api/health` reports `"master":"enabled|disabled"`.
- Admin session = httpOnly cookie signed with `AUTH_SECRET`, 8 hours.
  5 wrong PINs lock the keypad for 15 seconds (per server process).
- Audit trail: `sale.created` (written atomically inside `create_sale`),
  `admin.login`, `admin.login_failed`, `admin.login_master`,
  `admin.login_master_failed`, `staff.login`, `staff.login_failed`,
  `admin.logout` not logged,
  `product.created/updated/deleted`, `stock.adjusted` (Admin → Imbentaryo),
  `category.created/updated/deleted`, `pin.changed`, `pin.reset`,
  `pin.staff_changed`, `setting.updated`.
  Updates store `old` → `new` in `details` (visible under "Detalye").
- Day boundaries for reports use Philippine time (UTC+8).

## Deploy to Vercel

1. **Database:** copy the Project URL + `service_role` key from Supabase →
   Project Settings → API, and the **Session pooler** connection string from
   Supabase → Connect. The schema is created on the first request (or run
   the files in `supabase/migrations/` yourself, in order, in the SQL
   editor); `seed.sql` is optional starter items.
2. Push this repo to GitHub and **Import** it in Vercel (framework: Next.js,
   no build settings to change; Node 20.9+ is required and Vercel's default
   is newer).
3. In Vercel → Project → **Settings → Environment Variables**, add for
   Production (and Preview):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `AUTH_SECRET` (`openssl rand -hex 32`)
   - `SUPABASE_DB_URL` (lets the deploy create its own tables on first hit)
   - `MASTER_PIN` (optional — digits you choose; unlocks Admin + POS and
     replaces a forgotten PIN)
4. Deploy, then open `https://<your-app>.vercel.app/api/health` — it should
   return `{"ok":true,"database":"ok","schema":"ok","bootstrap":"enabled",
   "master":"enabled"}`
   (`"schema":"created"` on the request that built the tables,
   `"bootstrap":"disabled"` when `SUPABASE_DB_URL` isn't set,
   `"master":"disabled"` when `MASTER_PIN` isn't set). If something is
   missing it lists the variable names (never values).
5. Log in at `/admin` with PIN `1234` and change the PIN immediately.

Notes:

- No env vars are needed at build time — every page renders on request.
- Serving from Singapore (`sin1`: Vercel → Project → Settings → Functions)
  gives the lowest latency to a Philippine store + Supabase `ap-southeast-1`.
- The wrong-PIN throttle lives in memory, so on serverless it is per
  instance (5 wrong PINs → 15 s lock). Every attempt is still written to the
  audit log (Kasaysayan).
- The admin cookie is marked `secure` in production, so always use HTTPS
  (Vercel does this automatically).
- Any other Node host works the same way: set the env vars, HTTPS.
