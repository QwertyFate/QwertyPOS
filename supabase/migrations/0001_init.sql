-- ============================================================
-- QwertyPOS — initial schema
-- Run this in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

-- ============ TABLES ============

create table if not exists settings (
  key text primary key,
  value text not null
);

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  emoji text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(12,2) not null check (price >= 0),
  category_id uuid references categories(id) on delete set null,
  active boolean not null default true,
  sort_order integer not null default 0,
  -- Inventory: NULL = not tracked (walay limit), a number = on-hand stock.
  stock integer constraint products_stock_nonneg check (stock >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Databases created before inventory existed get the column here; the
-- `if not exists` makes this a no-op on fresh installs and replays.
alter table products add column if not exists stock integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'products'::regclass
      and conname = 'products_stock_nonneg'
  ) then
    alter table products add constraint products_stock_nonneg check (stock >= 0);
  end if;
end $$;

create table if not exists sales (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  total numeric(12,2) not null check (total >= 0),
  cash numeric(12,2) not null check (cash >= 0),
  change numeric(12,2) not null check (change >= 0),
  item_count integer not null check (item_count >= 0),
  status text not null default 'completed' check (status in ('completed', 'voided'))
);

create table if not exists sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null,
  quantity integer not null check (quantity > 0),
  line_total numeric(12,2) not null
);

create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor text not null default 'Staff',
  action text not null,
  entity text,
  entity_id text,
  summary text not null,
  details jsonb
);

-- ============ INDEXES ============

create index if not exists idx_products_category_id on products (category_id);
create index if not exists idx_sales_created_at on sales (created_at desc);
create index if not exists idx_sale_items_sale_id on sale_items (sale_id);
create index if not exists idx_audit_logs_created_at on audit_logs (created_at desc);
create index if not exists idx_audit_logs_action on audit_logs (action);

-- ============ TRIGGERS ============

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on products;
create trigger trg_products_updated_at
before update on products
for each row execute function public.touch_updated_at();

-- ============ RPC: create_sale ============
-- Atomically creates the sale + items + audit entry in one transaction.
-- Prices are re-read from the products table (never trusted from the client).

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

  insert into sale_items (sale_id, product_id, product_name, unit_price, quantity, line_total)
  select v_sale_id,
         (li.item ->> 'product_id')::uuid,
         li.item ->> 'product_name',
         (li.item ->> 'unit_price')::numeric,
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

-- ============ RPC: adjust_stock ============
-- Restock / stock correction from Admin → Imbentaryo. Atomic: the row is
-- locked, the result can never go below zero, and only tracked items
-- (stock is not null) can be adjusted. Toggle tracking in Admin → Usba.

create or replace function public.adjust_stock(p_product_id uuid, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_stock integer;
begin
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then
    raise exception 'BAD_QUANTITY';
  end if;

  select name, stock into v_name, v_stock
    from products
   where id = p_product_id
     for update;

  if not found then
    raise exception 'PRODUCT_NOT_FOUND';
  end if;

  if v_stock is null then
    raise exception 'STOCK_NOT_TRACKED';
  end if;

  if v_stock + p_delta < 0 then
    raise exception 'INSUFFICIENT_STOCK:%', v_name;
  end if;

  update products
     set stock = v_stock + p_delta
   where id = p_product_id;

  return v_stock + p_delta;
end;
$$;

-- ============ LOCKDOWN ============
-- All tables are only reachable with the service-role key (server-side).
-- RLS is enabled with NO policies, so the anon/authenticated keys can
-- read/write nothing at all.

alter table settings enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table audit_logs enable row level security;

revoke all on function public.create_sale(jsonb, numeric) from public;
revoke all on function public.adjust_stock(uuid, integer) from public;

-- anon/authenticated are Supabase's built-in roles. Guard the revokes so the
-- same file also runs on plain Postgres (self-hosted, Neon, local dev).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.create_sale(jsonb, numeric) from anon';
    execute 'revoke all on function public.adjust_stock(uuid, integer) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.create_sale(jsonb, numeric) from authenticated';
    execute 'revoke all on function public.adjust_stock(uuid, integer) from authenticated';
  end if;
end $$;

-- The app talks to the API with the service_role key. Supabase normally adds
-- these grants by itself, but the tables may be created by the app over a
-- direct connection instead of the SQL editor, in which case service_role ends
-- up with "permission denied for table settings". Grant explicitly; anon and
-- authenticated deliberately stay without any privileges.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant usage on schema public to service_role';
    execute 'grant select, insert, update, delete on settings, categories, products, sales, sale_items, audit_logs to service_role';
    execute 'grant usage, select on sequence public.audit_logs_id_seq to service_role';
    execute 'grant execute on function public.create_sale(jsonb, numeric) to service_role';
    execute 'grant execute on function public.adjust_stock(uuid, integer) to service_role';
    execute 'grant execute on function public.touch_updated_at() to service_role';
  end if;
end $$;

-- ============ DEFAULT SETTINGS ============
-- Default admin PIN is 1234 (scrypt hash below). Change it in Admin → Setting.
-- `language` is the UI language (ceb = Cebuano, en = English); the optional POS
-- PIN (`staff_pin_enabled`) starts off and has no default PIN — set one in
-- Admin → Setting → PIN sa POS to turn the gate on.

insert into settings (key, value) values
  ('admin_pin_hash', 'scrypt:5b7c4bc405c6a4e161651328849c9fab:5fb6f324f7ec2d916d9fb00e47ecb8e35a77d199b6666a4c7aee8d13eb2f05cc'),
  ('admin_pin_is_default', 'true'),
  ('store_name', 'QwertyPOS'),
  ('language', 'ceb'),
  ('staff_pin_enabled', 'false')
on conflict (key) do nothing;

