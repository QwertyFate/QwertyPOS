-- ============================================================
-- OPTIONAL demo data for QwertyPOS.
-- Run AFTER 0001_init.sql, only if you want starter categories/items.
-- Everything here can be edited or deleted in Admin → Usba.
-- ============================================================

insert into categories (name, sort_order) values
  ('Ilmnon', 1),
  ('Snacks', 2),
  ('Lata', 3),
  ('Rekado', 4),
  ('Panglimpyo', 5),
  ('Bugás', 6)
on conflict (name) do nothing;

-- stock: NULL = not tracked (walay limit), a number = on-hand quantity.
-- cost: the buy price ("Puhunan"), used for profit in Admin → Monitor.
--       NULL = not set. Both can be edited any time in Admin → Usba.
insert into products (name, price, category_id, sort_order, stock, cost)
select v.name, v.price, c.id, v.sort_order, v.stock, v.cost
from (values
  ('Coke 350ml', 25.00, 'Ilmnon', 1, 24, 21.00),
  ('Royal 350ml', 25.00, 'Ilmnon', 2, 12, 21.00),
  ('Bottled Water 500ml', 15.00, 'Ilmnon', 3, 30, 11.00),
  ('Kopiko 3in1', 10.00, 'Ilmnon', 4, 20, 8.00),
  ('Piattos', 20.00, 'Snacks', 1, 8, 16.00),
  ('Nova', 20.00, 'Snacks', 2, 10, 16.00),
  ('Chippy', 15.00, 'Snacks', 3, 6, 12.00),
  ('Skyflakes', 12.00, 'Snacks', 4, 4, 9.50),
  ('555 Sardines', 25.00, 'Lata', 1, 15, 21.00),
  ('Lucky Me Pancit Canton', 15.00, 'Lata', 2, 18, 12.50),
  ('Maggi Magic Sarap', 5.00, 'Rekado', 1, null, 4.00),
  ('Bagoong 100g', 15.00, 'Rekado', 2, 10, 12.00),
  ('Ariel Sachet', 10.00, 'Panglimpyo', 1, 12, 8.00),
  ('Safeguard 60g', 40.00, 'Panglimpyo', 2, 3, 32.00),
  ('Sinandomeng 1kg', 60.00, 'Bugás', 1, 20, 52.00)
) as v(name, price, category_name, sort_order, stock, cost)
join categories c on c.name = v.category_name
where not exists (select 1 from products p where p.name = v.name);
