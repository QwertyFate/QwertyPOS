export type Category = {
  id: string;
  name: string;
  sort_order: number;
};

export type Product = {
  id: string;
  name: string;
  /** Price in pesos. */
  price: number;
  category_id: string | null;
  active: boolean;
  sort_order: number;
  /** On-hand quantity. `null` = stock is not tracked (no limit). */
  stock: number | null;
  /** Buy price per item ("Puhunan"), used for profit. `null` = not set. */
  cost: number | null;
};

export type SaleItem = {
  id: string;
  product_id: string | null;
  product_name: string;
  /** Price in pesos. */
  unit_price: number;
  /** Cost ("Puhunan") at sale time in pesos. `null` = cost was not set then. */
  unit_cost: number | null;
  quantity: number;
  /** Line total in pesos. */
  line_total: number;
};

export type Sale = {
  id: string;
  created_at: string;
  total: number;
  cash: number;
  change: number;
  item_count: number;
  status: "completed" | "voided";
  sale_items?: SaleItem[];
};

export type AuditLog = {
  id: number;
  created_at: string;
  actor: string;
  action: string;
  entity: string | null;
  entity_id: string | null;
  summary: string;
  details: Record<string, unknown> | null;
};

/** Returned by the create_sale RPC. */
export type SaleResult = {
  sale_id: string;
  total: number;
  cash: number;
  change: number;
  item_count: number;
};

export type ActionError = {
  ok: false;
  error: string;
  message: string;
  count?: number;
};

export type ActionOk<T = undefined> = { ok: true; data?: T };

export type ActionResult<T = undefined> = ActionOk<T> | ActionError;
