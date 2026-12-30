-- ============================================================
-- 0002: optional product cost ("Puhunan") + cost snapshot on sale items
--
-- `products.cost` is the buy price of one item. It is optional (NULL = not
-- set); Admin → Usba can fill it in per product. The Monitor page uses it to
-- show profit (price − cost) and margin per item and for the whole period.
--
-- `sale_items.unit_cost` snapshots the cost at the moment of the sale, the
-- same way `unit_price` snapshots the price: changing a product's cost later
-- must not rewrite the profit of past sales. Sales made before a cost was set
-- keep NULL and simply count as "no cost known".
--
-- Every statement is idempotent so it can be replayed together with 0001.
-- ============================================================

alter table products add column if not exists cost numeric(12,2);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'products'::regclass
      and conname = 'products_cost_nonneg'
  ) then
    alter table products add constraint products_cost_nonneg check (cost >= 0);
  end if;
end $$;

alter table sale_items add column if not exists unit_cost numeric(12,2);

-- ============ RPC: create_sale (now snapshots unit_cost) ============
-- Same contract as in 0001_init.sql; the only change is that every line also
-- records the product's cost at sale time (NULL when the product has none).

create or replace function public.create_sale(p_items jsonb, p_cash numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_total numeric(12,2) := 0;
  v_change numeric(12,2);
  v_count integer := 0;
  v_item jsonb;
  v_product products%rowtype;
  v_qty integer;
  v_i integer;
  v_lines jsonb := '[]'::jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  if p_cash is null or p_cash < 0 then
    raise exception 'INSUFFICIENT_CASH';
  end if;

  for v_i in 0 .. jsonb_array_length(p_items) - 1 loop
    v_item := p_items -> v_i;

    v_qty := coalesce((v_item ->> 'quantity')::integer, 0);
    if v_qty <= 0 or v_qty > 10000 then
      raise exception 'BAD_QUANTITY';
    end if;

    select * into v_product
      from products
     where id = (v_item ->> 'product_id')::uuid
       and active = true;

    if not found then
      raise exception 'PRODUCT_NOT_FOUND';
    end if;

    -- Inventory: when the item tracks stock (stock is not null), take the
    -- quantity now. The update re-checks stock >= qty under a row lock, so two
    -- tills racing for the last piece cannot both sell it. Any later failure
    -- rolls this decrement back together with the rest of the sale.
    if v_product.stock is not null then
      update products
         set stock = stock - v_qty
       where id = v_product.id
         and stock >= v_qty;

      if not found then
        raise exception 'INSUFFICIENT_STOCK:%', v_product.name;
      end if;
    end if;

    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id,
      'product_name', v_product.name,
      'unit_price', v_product.price,
      'unit_cost', v_product.cost,
      'quantity', v_qty,
      'line_total', round(v_product.price * v_qty, 2)
    );

    v_total := v_total + (v_product.price * v_qty);
    v_count := v_count + v_qty;
  end loop;

  v_total := round(v_total, 2);

  if p_cash < v_total then
    raise exception 'INSUFFICIENT_CASH';
  end if;

  v_change := round(p_cash - v_total, 2);

  insert into sales (total, cash, change, item_count)
  values (v_total, p_cash, v_change, v_count)
  returning id into v_sale_id;

  insert into sale_items (sale_id, product_id, product_name, unit_price, unit_cost, quantity, line_total)
  select v_sale_id,
         (li.item ->> 'product_id')::uuid,
         li.item ->> 'product_name',
         (li.item ->> 'unit_price')::numeric,
         (li.item ->> 'unit_cost')::numeric,
         (li.item ->> 'quantity')::integer,
         (li.item ->> 'line_total')::numeric
    from jsonb_array_elements(v_lines) as li(item);

  insert into audit_logs (actor, action, entity, entity_id, summary, details)
  values (
    'Staff',
    'sale.created',
    'sale',
    v_sale_id::text,
    'Halig-i: ₱' || to_char(v_total, 'FM999,999,990.00')
      || ' (Kwarta ₱' || to_char(p_cash, 'FM999,999,990.00')
      || ', Sukli ₱' || to_char(v_change, 'FM999,999,990.00')
      || ', ' || v_count || ' ka item)',
    jsonb_build_object(
      'total', v_total,
      'cash', p_cash,
      'change', v_change,
      'item_count', v_count,
      'items', v_lines
    )
  );

  return jsonb_build_object(
    'sale_id', v_sale_id,
    'total', v_total,
    'cash', p_cash,
    'change', v_change,
    'item_count', v_count
  );
end;
$$;
