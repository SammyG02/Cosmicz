-- Cosmicz database. Paste all of this into Supabase > SQL Editor and press Run.
-- It is safe to run again: it never deletes products or orders.

-- People allowed into /admin. Having a login is not enough, you must be listed here.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.products (
  id text primary key,
  name text not null check (name <> ''),
  category text not null,
  size text not null default '',
  price integer not null check (price > 0),          -- santim: 185000 = 1,850 birr
  stock integer not null default 0 check (stock >= 0),
  image text not null,
  about text not null default '',
  use text not null default '',
  visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id bigint generated always as identity primary key,
  reference text not null unique,
  status text not null default 'new' check (status in ('new', 'confirmed', 'delivered', 'cancelled')),
  name text not null,
  phone text not null,
  city text not null,
  address text not null,
  note text not null default '',
  payment text not null,
  items jsonb not null,                               -- name and price as they were when ordered
  total integer not null,
  created_at timestamptz not null default now()
);
create index if not exists orders_status_created on public.orders (status, created_at desc);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;

-- Who can see and change what.
alter table public.admins enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

revoke all on public.admins, public.products, public.orders from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update on public.products to authenticated;
grant select on public.orders to authenticated;
grant update (status) on public.orders to authenticated;

drop policy if exists "Everyone sees visible products" on public.products;
create policy "Everyone sees visible products" on public.products
  for select to anon, authenticated using (visible or (select public.is_admin()));
drop policy if exists "Admins add products" on public.products;
create policy "Admins add products" on public.products
  for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "Admins edit products" on public.products;
create policy "Admins edit products" on public.products
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins see orders" on public.orders;
create policy "Admins see orders" on public.orders
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Saves an order and takes its items out of stock, or does neither.
-- Only api/order.js can call this, using the secret key.
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  existing public.orders;
  item record;
  product public.products;
  lines jsonb := '[]';
  sum_total integer := 0;
begin
  -- A retry of an order we already saved must not be saved twice.
  perform pg_advisory_xact_lock(hashtext(p->>'reference'));
  select * into existing from public.orders where reference = p->>'reference';
  if found then
    if existing.phone <> p->>'phone' then raise exception 'reference_used'; end if;
    update public.orders
      set name = p->>'name', city = p->>'city', address = p->>'address', note = p->>'note'
      where id = existing.id and status = 'new';
    return jsonb_build_object('repeat', true, 'total', existing.total, 'items', existing.items);
  end if;

  -- Always lock products in the same order, so two orders cannot block each other.
  for item in
    select i->>'id' as id, (i->>'quantity')::integer as quantity
    from jsonb_array_elements(p->'items') i order by 1
  loop
    if item.quantity is null or item.quantity < 1 then raise exception 'invalid'; end if;
    select * into product from public.products where id = item.id and visible for update;
    if not found or product.stock < item.quantity then raise exception 'sold_out'; end if;
    update public.products set stock = stock - item.quantity where id = item.id;
    lines := lines || jsonb_build_object(
      'id', product.id, 'name', product.name, 'size', product.size,
      'price', product.price, 'quantity', item.quantity);
    sum_total := sum_total + product.price * item.quantity;
  end loop;

  if lines = '[]' then raise exception 'invalid'; end if;
  if sum_total is distinct from (p->>'total')::integer then raise exception 'price_changed'; end if;

  insert into public.orders (reference, name, phone, city, address, note, payment, items, total)
  values (p->>'reference', p->>'name', p->>'phone', p->>'city', p->>'address', p->>'note', p->>'payment', lines, sum_total);
  return jsonb_build_object('repeat', false, 'total', sum_total, 'items', lines);
end $$;

-- Cancelling puts the items back in stock. Undoing a cancellation takes them out again.
create or replace function public.order_status_stock() returns trigger
language plpgsql set search_path = '' as $$
declare
  item record;
  direction integer;
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then direction := 1;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then direction := -1;
  else return new;
  end if;
  for item in
    select i->>'id' as id, (i->>'quantity')::integer as quantity
    from jsonb_array_elements(new.items) i order by 1
  loop
    update public.products set stock = stock + direction * item.quantity
      where id = item.id and stock + direction * item.quantity >= 0;
    if not found and direction = -1 then raise exception 'not_enough_stock'; end if;
  end loop;
  return new;
end $$;
drop trigger if exists order_status_stock on public.orders;
create trigger order_status_stock before update of status on public.orders
  for each row execute function public.order_status_stock();

revoke all on function public.place_order(jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb) to service_role;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Product photos: anyone can view them, only admins can upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists "Admins upload product photos" on storage.objects;
create policy "Admins upload product photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'products' and (select public.is_admin()));
