import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getLabels } from "@/lib/i18n";
import { hasMasterPin, isStaff, isStaffPinRequired } from "@/lib/auth";
import type { Category, Product } from "@/lib/types";
import PosClient from "./pos-client";
import StaffGate from "./staff-gate";

export const dynamic = "force-dynamic";

type RawProduct = Omit<Product, "price" | "cost"> & {
  price: number | string;
  cost: number | string | null;
};

export default async function PosPage() {
  const supabase = await getDb();
  const [settings, L, staffPinRequired, staffUnlocked, catRes, prodRes] =
    await Promise.all([
      getSettings(),
      getLabels(),
      isStaffPinRequired(),
      isStaff(),
      supabase
        .from("categories")
        .select("id, name, sort_order")
        .order("sort_order")
        .order("name"),
      supabase
        .from("products")
        .select("id, name, price, category_id, active, sort_order, stock, cost")
        .eq("active", true)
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

  const storeName = settings.store_name ?? L.storeDefault;

  // Admin → Setting → PIN sa POS: when on (and a PIN is saved), the till asks
  // for the staff PIN before selling.
  if (staffPinRequired && !staffUnlocked) {
    return <StaffGate storeName={storeName} masterEnabled={hasMasterPin()} />;
  }

  return (
    <PosClient
      storeName={storeName}
      staffPinEnabled={staffPinRequired}
      categories={categories}
      products={products}
    />
  );
}
