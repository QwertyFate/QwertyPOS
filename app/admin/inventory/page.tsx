import { hasMasterPin, isAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { Category, Product } from "@/lib/types";
import PinGate from "../pin-gate";
import InventoryClient from "./inventory-client";

export const dynamic = "force-dynamic";

type RawProduct = Omit<Product, "price" | "cost"> & {
  price: number | string;
  cost: number | string | null;
};

export default async function InventoryPage() {
  const admin = await isAdmin();
  if (!admin) return <PinGate masterEnabled={hasMasterPin()} />;

  const supabase = await getDb();
  const [catRes, prodRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, sort_order")
      .order("sort_order")
      .order("name"),
    supabase
      .from("products")
      .select("id, name, price, category_id, active, sort_order, stock, cost")
      .order("name"),
  ]);

  if (catRes.error) throw new Error(catRes.error.message);
  if (prodRes.error) throw new Error(prodRes.error.message);

  const categories = (catRes.data ?? []) as Category[];
  const products = ((prodRes.data ?? []) as RawProduct[]).map((p) => ({
    ...p,
    price: Number(p.price),
    cost: p.cost === null || p.cost === undefined ? null : Number(p.cost),
  }));

  return <InventoryClient categories={categories} products={products} />;
}
