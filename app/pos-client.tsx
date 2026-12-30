"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLabels } from "./i18n-provider";
import { stockState } from "@/lib/inventory";
import { formatPeso, toCents } from "@/lib/money";
import type { Category, Product, SaleResult } from "@/lib/types";
import { staffLogout } from "./actions/admin";
import { completeSale } from "./actions/pos";
import { CartPanel, DoneModal, PayModal, type CartLine } from "./pos-cart";
import { IconBasket, IconLock, IconPlus, IconSearch, IconX } from "./icons";

type Props = {
  storeName: string;
  /** True while the optional POS PIN is switched on (shows the lock button). */
  staffPinEnabled: boolean;
  categories: Category[];
  products: Product[];
};

type Section = {
  key: string;
  title: string;
  items: Product[];
};

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const i = text.toLowerCase().indexOf(query);
  if (i === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-mark px-0.5 text-ink">
        {text.slice(i, i + query.length)}
      </mark>
      {text.slice(i + query.length)}
    </>
  );
}

function ProductTile({
  product,
  qty,
  query,
  onAdd,
}: {
  product: Product;
  qty: number;
  query: string;
  onAdd: () => void;
}) {
  const L = useLabels();
  const state = stockState(product.stock);
  // How many more can go in the basket; null when stock is not tracked.
  const remaining = product.stock === null ? null : product.stock - qty;
  const soldOut = remaining !== null && remaining <= 0;
  const stockLabel =
    state === "out"
      ? L.noStock
      : state === "low"
        ? `${L.lowStock}: ${product.stock}`
        : `${L.stock}: ${product.stock}`;

  return (
    <button
      type="button"
      onClick={onAdd}
      disabled={soldOut}
      className="relative flex min-h-28 flex-col justify-between gap-2.5 rounded-2xl border-2 border-line bg-card p-3 text-left transition active:scale-[0.98] active:border-leaf active:bg-leaf-soft disabled:opacity-55 disabled:active:scale-100 disabled:active:border-line disabled:active:bg-card sm:gap-3 sm:p-3.5"
    >
      {qty > 0 && (
        <span className="tnum absolute -top-2 -right-2 flex h-8 min-w-8 items-center justify-center rounded-full bg-leaf px-2 text-base font-bold text-paper shadow-sm">
          {qty}
        </span>
      )}
      <span className="line-clamp-3 text-lg leading-snug font-semibold break-words text-ink">
        <Highlight text={product.name} query={query} />
      </span>
      <span className="flex flex-col gap-1.5 sm:gap-2">
        {product.stock !== null && (
          <span
            className={`tnum text-sm font-bold ${
              state === "out"
                ? "text-brick"
                : state === "low"
                  ? "text-ochre"
                  : "text-ink-faint"
            }`}
          >
            {stockLabel}
          </span>
        )}
        <span className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
          <span className="tnum font-display min-w-0 text-xl leading-none font-semibold break-words text-leaf-deep sm:text-2xl">
            {formatPeso(toCents(product.price))}
          </span>
          <span className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-line text-ink-soft sm:h-9 sm:w-9">
            <IconPlus className="h-4 w-4" />
          </span>
        </span>
      </span>
    </button>
  );
}

export default function PosClient({
  storeName,
  staffPinEnabled,
  categories,
  products,
}: Props) {
  const router = useRouter();
  const L = useLabels();

  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [done, setDone] = useState<SaleResult | null>(null);

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const counts = useMemo(() => {
    const byCat = new Map<string, number>();
    let uncat = 0;
    for (const p of products) {
      if (p.category_id && catById.has(p.category_id)) {
        byCat.set(p.category_id, (byCat.get(p.category_id) ?? 0) + 1);
      } else {
        uncat += 1;
      }
    }
    return { byCat, uncat };
  }, [products, catById]);

  const q = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const cat = p.category_id ? catById.get(p.category_id) : undefined;
      if (catFilter === "uncat") {
        if (cat) return false;
      } else if (catFilter !== "all") {
        if (p.category_id !== catFilter) return false;
      }
      if (!q) return true;
      const inName = p.name.toLowerCase().includes(q);
      const inCat = (cat?.name ?? "").toLowerCase().includes(q);
      return inName || inCat;
    });
  }, [products, catById, catFilter, q]);

  const browsing = !q && catFilter === "all";

  const sections = useMemo<Section[]>(() => {
    if (!browsing) return [];
    const out: Section[] = [];
    for (const cat of categories) {
      const items = filtered.filter((p) => p.category_id === cat.id);
      if (items.length > 0) {
        out.push({ key: cat.id, title: cat.name, items });
      }
    }
    const uncatItems = filtered.filter(
      (p) => !p.category_id || !catById.has(p.category_id),
    );
    if (uncatItems.length > 0) {
      out.push({ key: "uncat", title: L.uncategorized, items: uncatItems });
    }
    return out;
  }, [browsing, categories, filtered, catById, L]);

  const qtyById = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of cart) m.set(l.productId, l.qty);
    return m;
  }, [cart]);

  const totalCents = cart.reduce((s, l) => s + l.priceCents * l.qty, 0);
  const totalQty = cart.reduce((s, l) => s + l.qty, 0);

  function addToCart(p: Product) {
    setCart((prev) => {
      const found = prev.find((l) => l.productId === p.id);
      const current = found?.qty ?? 0;
      // Tracked stock caps what can go in the basket. The server checks again.
      if (p.stock !== null && current >= p.stock) return prev;
      if (found) {
        return prev.map((l) =>
          l.productId === p.id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          priceCents: toCents(p.price),
          qty: 1,
        },
      ];
    });
  }

  function inc(id: string) {
    const product = productById.get(id);
    setCart((prev) =>
      prev.map((l) => {
        if (l.productId !== id) return l;
        if (product && product.stock !== null && l.qty >= product.stock) {
          return l;
        }
        return { ...l, qty: l.qty + 1 };
      }),
    );
  }

  function dec(id: string) {
    setCart((prev) =>
      prev.map((l) =>
        l.productId === id && l.qty > 1 ? { ...l, qty: l.qty - 1 } : l,
      ),
    );
  }

  function remove(id: string) {
    setCart((prev) => prev.filter((l) => l.productId !== id));
  }

  function startPay() {
    setCartOpen(false);
    setPayError(null);
    setPayOpen(true);
  }

  async function confirmPay(cashCents: number) {
    setBusy(true);
    setPayError(null);
    const res = await completeSale({
      items: cart.map((l) => ({ product_id: l.productId, quantity: l.qty })),
      cash: cashCents / 100,
    });
    setBusy(false);
    if (!res.ok) {
      setPayError(res.message);
      if (
        res.error === "PRODUCT_NOT_FOUND" ||
        res.error === "INSUFFICIENT_STOCK" ||
        res.error === "UNAUTHORIZED_STAFF"
      ) {
        router.refresh();
      }
      return;
    }
    if (res.data) {
      setDone(res.data);
      setPayOpen(false);
      setCartOpen(false);
      setCart([]);
    }
  }

  function newSale() {
    setDone(null);
    setPayError(null);
    setQuery("");
    setCatFilter("all");
    router.refresh();
  }

  async function lockPos() {
    setCartOpen(false);
    setPayOpen(false);
    setDone(null);
    await staffLogout();
    router.refresh();
  }

  const chips: { key: string; label: string; count: number }[] = [
    { key: "all", label: L.all, count: products.length },
    ...categories.map((c) => ({
      key: c.id,
      label: c.name,
      count: counts.byCat.get(c.id) ?? 0,
    })),
  ];
  if (counts.uncat > 0) {
    chips.push({
      key: "uncat",
      label: L.uncategorized,
      count: counts.uncat,
    });
  }

  // Phones keep two columns; from sm up the grid adds as many ~10rem columns
  // as the space allows (tablet portrait 3, tablet/desktop with the cart open 4+).
  const gridClass =
    "grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] sm:gap-3";

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-card/90 px-4 py-3 backdrop-blur">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.22em] text-ink-faint uppercase">
            {L.storeEyebrow}
          </p>
          <h1 className="font-display line-clamp-2 text-2xl leading-tight font-semibold tracking-tight break-words text-ink sm:text-3xl">
            {storeName}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {staffPinEnabled && (
            <button
              type="button"
              onClick={lockPos}
              aria-label={L.lockPos}
              className="flex h-12 shrink-0 items-center gap-2 rounded-2xl border-2 border-line bg-paper px-3 text-base font-bold text-ink-soft transition active:scale-95 sm:px-4"
            >
              <IconLock className="h-5 w-5" />
              <span className="hidden sm:inline">{L.lock}</span>
            </button>
          )}
          <Link
            href="/admin"
            className="flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-ink px-4 text-base font-bold text-paper transition active:scale-95"
          >
            <IconLock className="h-5 w-5" />
            {L.admin}
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-line bg-card/70 p-3">
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-faint">
                <IconSearch className="h-6 w-6" />
              </span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={L.searchPlaceholder}
                aria-label={L.searchPlaceholder}
                inputMode="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="h-16 w-full rounded-2xl border-2 border-line bg-card pr-14 pl-14 text-xl font-semibold text-ink placeholder:font-medium placeholder:text-ink-faint focus:border-leaf sm:text-2xl"
              />
              {query !== "" && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={L.clear}
                  className="absolute top-1/2 right-2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl border-2 border-line bg-paper text-ink-soft active:scale-95"
                >
                  <IconX className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {chips.map((chip) => {
                const active = catFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setCatFilter(chip.key)}
                    className={`flex h-14 max-w-[min(78vw,20rem)] shrink-0 items-center gap-2 rounded-2xl border-2 px-4 text-lg font-bold transition active:scale-[0.97] ${
                      active
                        ? "border-leaf bg-leaf text-paper"
                        : "border-line bg-card text-ink-soft"
                    }`}
                  >
                    <span className="min-w-0 truncate">{chip.label}</span>
                    <span
                      className={`tnum shrink-0 text-base font-semibold ${
                        active ? "text-paper/70" : "text-ink-faint"
                      }`}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {!browsing && (
            <div className="flex shrink-0 items-center justify-between px-4 pt-3">
              <p className="text-lg font-semibold text-ink-faint">
                {L.itemsFound(filtered.length)}
              </p>
              {(q !== "" || catFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setCatFilter("all");
                  }}
                  className="h-10 rounded-xl border-2 border-line bg-card px-3 text-base font-bold text-ink-soft active:scale-95"
                >
                  {L.clear}
                </button>
              )}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-28 lg:pb-3">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
                <p className="font-display text-2xl font-semibold text-ink-faint">
                  {L.noResults}
                </p>
                {catFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => setCatFilter("all")}
                    className="h-14 rounded-2xl bg-leaf px-6 text-xl font-bold text-paper active:scale-95"
                  >
                    {L.searchAll}
                  </button>
                )}
                {q !== "" && catFilter === "all" && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="h-14 rounded-2xl border-2 border-line bg-card px-6 text-xl font-bold text-ink-soft active:scale-95"
                  >
                    {L.clear}
                  </button>
                )}
              </div>
            ) : browsing ? (
              <div className="space-y-6">
                {sections.map((section) => (
                  <section key={section.key}>
                    <h2 className="sticky top-0 z-10 -mx-3 flex items-baseline gap-2 border-b border-line bg-paper/95 px-3 py-2 backdrop-blur">
                      <span className="font-display min-w-0 text-2xl leading-tight font-semibold tracking-tight break-words text-ink">
                        {section.title}
                      </span>
                      <span className="tnum shrink-0 text-base font-semibold text-ink-faint">
                        {section.items.length}
                      </span>
                    </h2>
                    <div className={`mt-3 ${gridClass}`}>
                      {section.items.map((p) => (
                        <ProductTile
                          key={p.id}
                          product={p}
                          qty={qtyById.get(p.id) ?? 0}
                          query=""
                          onAdd={() => addToCart(p)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <div className={gridClass}>
                {filtered.map((p) => (
                  <ProductTile
                    key={p.id}
                    product={p}
                    qty={qtyById.get(p.id) ?? 0}
                    query={q}
                    onAdd={() => addToCart(p)}
                  />
                ))}
              </div>
            )}
          </div>
        </main>

        <aside className="hidden w-[380px] shrink-0 border-l border-line bg-card lg:block xl:w-[420px]">
          <CartPanel
            lines={cart}
            totalCents={totalCents}
            onInc={inc}
            onDec={dec}
            onRemove={remove}
            onPay={startPay}
          />
        </aside>
      </div>

      {/* Mobile bottom bar — safe-area padding keeps it above the home indicator. */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-line bg-card/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex h-16 min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border-2 border-line bg-paper px-4 active:scale-[0.99]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <IconBasket className="h-5 w-5 shrink-0 text-ink-faint" />
            <span className="truncate text-lg font-bold text-ink">
              {L.basket}{" "}
              <span className="tnum text-ink-faint">({totalQty})</span>
            </span>
          </span>
          <span className="tnum font-display shrink-0 text-2xl font-semibold text-leaf-deep">
            {formatPeso(totalCents)}
          </span>
        </button>
        <button
          type="button"
          disabled={cart.length === 0}
          onClick={startPay}
          className="h-16 shrink-0 rounded-2xl bg-leaf px-6 text-2xl font-bold tracking-wide text-paper active:scale-95 disabled:bg-line disabled:text-ink-faint"
        >
          {L.pay}
        </button>
      </div>

      {cartOpen && (
        <div className="animate-fade fixed inset-0 z-40 bg-ink/50 lg:hidden">
          <div className="animate-rise absolute inset-x-0 top-12 bottom-0 overflow-hidden rounded-t-3xl border-t border-line bg-card">
            <div className="flex h-16 items-center justify-end border-b border-line px-4">
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="flex h-12 items-center gap-2 rounded-2xl border-2 border-line bg-paper px-4 text-base font-bold text-ink-soft active:scale-95"
              >
                <IconX className="h-4 w-4" />
                {L.cancel}
              </button>
            </div>
            <div className="h-[calc(100%-4rem)]">
              <CartPanel
                lines={cart}
                totalCents={totalCents}
                onInc={inc}
                onDec={dec}
                onRemove={remove}
                onPay={startPay}
              />
            </div>
          </div>
        </div>
      )}

      {payOpen && !done && (
        <PayModal
          totalCents={totalCents}
          busy={busy}
          error={payError}
          onConfirm={confirmPay}
          onClose={() => {
            setPayOpen(false);
            setPayError(null);
          }}
        />
      )}
      {done && <DoneModal result={done} onNew={newSale} />}
    </div>
  );
}


