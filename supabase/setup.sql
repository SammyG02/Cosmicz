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

-- Added later. Each line is skipped if it is already there.
alter table public.products add column if not exists compare_price integer check (compare_price > 0);
alter table public.products add column if not exists photos text[] not null default '{}';
alter table public.products add column if not exists featured boolean not null default false;
alter table public.orders add column if not exists delivery_name text not null default '';
alter table public.orders add column if not exists delivery_fee integer not null default 0;
alter table public.orders add column if not exists source text not null default '';  -- scrambled internet address, to limit fake orders
alter table public.orders add column if not exists alerted boolean not null default false;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('new', 'confirmed', 'shipped', 'delivered', 'cancelled'));
create index if not exists orders_phone on public.orders (phone, created_at desc);
create index if not exists orders_source on public.orders (source, created_at desc);

create table if not exists public.categories (
  name text primary key check (name <> '' and name = btrim(name)),
  position integer not null default 0
);
insert into public.categories (name, position)
  select * from (values ('Skin', 1), ('Hair', 2), ('Body', 3), ('Health', 4)) v
  where not exists (select 1 from public.categories);
insert into public.categories (name, position)
  select distinct category, 99 from public.products on conflict do nothing;
alter table public.products drop constraint if exists products_category_fkey;
alter table public.products add constraint products_category_fkey
  foreign key (category) references public.categories (name) on update cascade;
create index if not exists products_category on public.products (category);

-- Shades, sizes and so on. While a product has active options, its own price and
-- stock are kept equal to the lowest price and the total stock of those options.
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  name text not null check (name <> ''),
  price integer not null check (price > 0),
  stock integer not null default 0 check (stock >= 0),
  position integer not null default 0,
  active boolean not null default true
);
create index if not exists product_variants_product on public.product_variants (product_id);

create table if not exists public.delivery_options (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  fee integer not null check (fee >= 0),
  position integer not null default 0
);
create unique index if not exists delivery_options_name on public.delivery_options (lower(name));

-- One row of shop details. Anything left empty is not shown in the shop.
create table if not exists public.settings (
  id boolean primary key default true check (id),
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  telegram text not null default '',
  instagram text not null default '',
  tiktok text not null default '',
  facebook text not null default '',
  about text not null default '',
  delivery text not null default '',
  returns text not null default '',
  privacy text not null default ''
);
insert into public.settings default values on conflict do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;

-- Who can see and change what.
alter table public.admins enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.categories enable row level security;
alter table public.product_variants enable row level security;
alter table public.delivery_options enable row level security;
alter table public.settings enable row level security;

revoke all on public.admins, public.products, public.orders from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update on public.products to authenticated;
grant select on public.orders to authenticated;
grant update (status) on public.orders to authenticated;
revoke all on public.categories, public.product_variants, public.delivery_options, public.settings from anon, authenticated;
grant select on public.categories, public.product_variants, public.delivery_options, public.settings to anon, authenticated;
grant insert, update on public.product_variants to authenticated;
grant insert, update, delete on public.categories, public.delivery_options to authenticated;
grant update on public.settings to authenticated;

drop policy if exists "Everyone sees categories" on public.categories;
create policy "Everyone sees categories" on public.categories for select to anon, authenticated using (true);
drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories" on public.categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Everyone sees delivery options" on public.delivery_options;
create policy "Everyone sees delivery options" on public.delivery_options for select to anon, authenticated using (true);
drop policy if exists "Admins manage delivery options" on public.delivery_options;
create policy "Admins manage delivery options" on public.delivery_options
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Everyone sees settings" on public.settings;
create policy "Everyone sees settings" on public.settings for select to anon, authenticated using (true);
drop policy if exists "Admins edit settings" on public.settings;
create policy "Admins edit settings" on public.settings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Everyone sees options of visible products" on public.product_variants;
create policy "Everyone sees options of visible products" on public.product_variants
  for select to anon, authenticated using (
    (select public.is_admin())
    or (active and exists (select 1 from public.products p where p.id = product_id and p.visible)));
drop policy if exists "Admins add options" on public.product_variants;
create policy "Admins add options" on public.product_variants
  for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "Admins edit options" on public.product_variants;
create policy "Admins edit options" on public.product_variants
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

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

create or replace function public.sync_product_from_variants() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.products p set stock = v.stock, price = v.price
  from (select sum(stock)::integer as stock, min(price) as price
        from public.product_variants where product_id = new.product_id and active) v
  where p.id = new.product_id and v.price is not null
    and (p.stock, p.price) is distinct from (v.stock, v.price);
  return null;
end $$;
drop trigger if exists sync_product_from_variants on public.product_variants;
create trigger sync_product_from_variants after insert or update on public.product_variants
  for each row execute function public.sync_product_from_variants();

-- Everything the shop shows, in one request.
create or replace function public.storefront() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'products', coalesce((
      select jsonb_agg(to_jsonb(p) || jsonb_build_object('variants', coalesce((
        select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'price', v.price, 'stock', v.stock) order by v.position)
        from public.product_variants v where v.product_id = p.id and v.active), '[]')) order by p.created_at desc)
      from public.products p where p.visible), '[]'),
    'categories', coalesce((select jsonb_agg(name order by position, name) from public.categories), '[]'),
    'delivery', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'fee', fee) order by position, name) from public.delivery_options), '[]'),
    'settings', (select to_jsonb(s) - 'id' from public.settings s))
$$;

-- Saves a product and its options together. A stock number is only written if the admin
-- changed it, and is refused if an order changed it since the form was opened.
create or replace function public.save_product(p jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  current public.products;
  option jsonb;
  existing public.product_variants;
  option_id uuid;
  kept uuid[] := '{}';
  options jsonb := coalesce(p->'variants', '[]');
  has_options boolean := jsonb_array_length(coalesce(p->'variants', '[]')) > 0;
  place integer := 0;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  if (select count(*) <> count(distinct lower(btrim(o->>'name'))) from jsonb_array_elements(options) o) then
    raise exception 'duplicate_option';
  end if;

  select * into current from public.products where id = p->>'id' for update;
  if not found then
    insert into public.products (id, name, category, size, price, stock, compare_price, image, photos, featured, about, use, visible)
    values (p->>'id', p->>'name', p->>'category', p->>'size',
      case when has_options then (options->0->>'price')::integer else (p->>'price')::integer end,
      case when has_options then 0 else (p->>'stock')::integer end,
      (p->>'compare_price')::integer, p->>'image', array(select jsonb_array_elements_text(p->'photos')),
      (p->>'featured')::boolean, p->>'about', p->>'use', (p->>'visible')::boolean);
  else
    if not has_options and (p->>'stock')::integer is distinct from (p->>'stock_was')::integer
      and current.stock is distinct from (p->>'stock_was')::integer
      and current.stock is distinct from (p->>'stock')::integer then
      raise exception 'stock_changed';
    end if;
    -- The first time stock is split into options, it must still be what the admin saw.
    if has_options and current.stock is distinct from (p->>'stock_was')::integer
      and not exists (select 1 from public.product_variants where product_id = current.id and active) then
      raise exception 'stock_changed';
    end if;
    update public.products set
      name = p->>'name', category = p->>'category', size = p->>'size',
      price = case when has_options then price else (p->>'price')::integer end,
      stock = case when has_options or (p->>'stock')::integer is not distinct from (p->>'stock_was')::integer
        then stock else (p->>'stock')::integer end,
      compare_price = (p->>'compare_price')::integer, image = p->>'image',
      photos = array(select jsonb_array_elements_text(p->'photos')),
      featured = (p->>'featured')::boolean, about = p->>'about', use = p->>'use', visible = (p->>'visible')::boolean
    where id = current.id;
  end if;

  for option in select o from jsonb_array_elements(options) o loop
    option_id := (option->>'id')::uuid;
    if option_id is null then
      insert into public.product_variants (product_id, name, price, stock, position)
      values (p->>'id', btrim(option->>'name'), (option->>'price')::integer, (option->>'stock')::integer, place)
      returning id into option_id;
    else
      select * into existing from public.product_variants where id = option_id and product_id = p->>'id' for update;
      if not found then raise exception 'invalid'; end if;
      if (option->>'stock')::integer is distinct from (option->>'stock_was')::integer
        and existing.stock is distinct from (option->>'stock_was')::integer then
        raise exception 'stock_changed';
      end if;
      update public.product_variants set name = btrim(option->>'name'), price = (option->>'price')::integer,
        stock = case when (option->>'stock')::integer is not distinct from (option->>'stock_was')::integer
          then stock else (option->>'stock')::integer end,
        position = place, active = true
      where id = option_id;
    end if;
    kept := kept || option_id;
    place := place + 1;
  end loop;
  update public.product_variants set active = false
    where product_id = p->>'id' and active and id <> all (kept);
end $$;

create or replace function public.order_key(items jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_agg(jsonb_build_array(i->>'id', coalesce(i->>'variant', ''), i->'quantity')
    order by i->>'id', coalesce(i->>'variant', '')) from jsonb_array_elements(items) i
$$;

-- Saves an order and takes its items out of stock, or does neither.
-- Only the server can call this, using the secret key.
create or replace function public.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  existing public.orders;
  item record;
  product public.products;
  option public.product_variants;
  way public.delivery_options;
  lines jsonb := '[]';
  sum_total integer := 0;
begin
  -- A retry of an order we already saved must not be saved twice.
  perform pg_advisory_xact_lock(hashtext(p->>'reference'));
  select * into existing from public.orders where reference = p->>'reference';
  if found then
    if existing.status = 'cancelled' then raise exception 'order_cancelled'; end if;
    select * into way from public.delivery_options where id = nullif(p->>'delivery', '')::uuid;
    if existing.phone <> p->>'phone' or existing.total is distinct from (p->>'total')::integer
      or existing.delivery_name <> coalesce(way.name, '')
      or public.order_key(existing.items) is distinct from public.order_key(p->'items')
      or (existing.status <> 'new' and (existing.name, existing.city, existing.address, existing.note)
        is distinct from (p->>'name', p->>'city', p->>'address', p->>'note')) then
      raise exception 'reference_used';
    end if;
    update public.orders
      set name = p->>'name', city = p->>'city', address = p->>'address', note = p->>'note'
      where id = existing.id and status = 'new';
    return jsonb_build_object('alerted', existing.alerted, 'total', existing.total, 'items', existing.items,
      'delivery_name', existing.delivery_name, 'delivery_fee', existing.delivery_fee);
  end if;

  -- Fake orders would empty the shelves. Many phones share one internet address in
  -- Ethiopia, so that limit is much looser than the one for a phone number.
  perform pg_advisory_xact_lock(hashtext(p->>'phone'));
  if coalesce(p->>'source', '') <> '' then perform pg_advisory_xact_lock(hashtext(p->>'source')); end if;
  if (select count(*) from public.orders where phone = p->>'phone' and status = 'new' and created_at > now() - interval '1 day') >= 5
    or (coalesce(p->>'source', '') <> '' and
      (select count(*) from public.orders where source = p->>'source' and created_at > now() - interval '1 hour') >= 30) then
    raise exception 'too_many';
  end if;

  -- Always lock products in the same order, so two orders cannot block each other.
  for item in
    select i->>'id' as id, nullif(i->>'variant', '')::uuid as variant, (i->>'quantity')::integer as quantity
    from jsonb_array_elements(p->'items') i order by 1, 2
  loop
    if item.quantity is null or item.quantity < 1 then raise exception 'invalid'; end if;
    select * into product from public.products where id = item.id and visible for update;
    if not found then raise exception 'sold_out'; end if;
    option := null;
    if item.variant is not null then
      select * into option from public.product_variants
        where id = item.variant and product_id = item.id and active for update;
      if not found or option.stock < item.quantity then raise exception 'sold_out'; end if;
      update public.product_variants set stock = stock - item.quantity where id = option.id;
    else
      if product.stock < item.quantity
        or exists (select 1 from public.product_variants where product_id = item.id and active) then
        raise exception 'sold_out';
      end if;
      update public.products set stock = stock - item.quantity where id = item.id;
    end if;
    lines := lines || jsonb_build_object(
      'id', product.id, 'variant', coalesce(option.id::text, ''), 'name', product.name,
      'size', coalesce(option.name, product.size), 'price', coalesce(option.price, product.price), 'quantity', item.quantity);
    sum_total := sum_total + coalesce(option.price, product.price) * item.quantity;
  end loop;
  if lines = '[]' then raise exception 'invalid'; end if;

  -- The customer must pick a delivery option as soon as the shop has any.
  if exists (select 1 from public.delivery_options) then
    select * into way from public.delivery_options where id = nullif(p->>'delivery', '')::uuid;
    if not found then raise exception 'price_changed'; end if;
    sum_total := sum_total + way.fee;
  end if;
  if sum_total is distinct from (p->>'total')::integer then raise exception 'price_changed'; end if;

  insert into public.orders (reference, name, phone, city, address, note, payment, items, total, delivery_name, delivery_fee, source)
  values (p->>'reference', p->>'name', p->>'phone', p->>'city', p->>'address', p->>'note', p->>'payment', lines, sum_total,
    coalesce(way.name, ''), coalesce(way.fee, 0), coalesce(p->>'source', ''));
  return jsonb_build_object('alerted', false, 'total', sum_total, 'items', lines,
    'delivery_name', coalesce(way.name, ''), 'delivery_fee', coalesce(way.fee, 0));
end $$;

-- Remembers that the owner was told, so a retry only sends an alert that is still missing.
create or replace function public.order_alerted(p_reference text) returns void
language sql security definer set search_path = '' as $$
  update public.orders set alerted = true where reference = p_reference
$$;

-- What a customer may see about their own order. Needs both the number and the phone.
create or replace function public.track_order(p_reference text, p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('reference', reference, 'status', status, 'items', items, 'total', total,
    'delivery_name', delivery_name, 'delivery_fee', delivery_fee, 'created_at', created_at)
  from public.orders where reference = p_reference and phone = p_phone
$$;

-- Cancelling puts the items back in stock. Undoing a cancellation takes them out again.
-- If a product was given options, or lost them, since the order, there is no right place to
-- put the item back. It is then marked `returned: false`, and the admin is told.
create or replace function public.order_status_stock() returns trigger
language plpgsql set search_path = '' as $$
declare
  item record;
  direction integer;
  lines jsonb := '[]';
  moved boolean;
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then direction := 1;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then direction := -1;
  else return new;
  end if;
  for item in
    select i as line, i->>'id' as id, nullif(i->>'variant', '')::uuid as variant,
      direction * (i->>'quantity')::integer as change, coalesce((i->>'returned')::boolean, true) as returned
    from jsonb_array_elements(new.items) i order by 2, 3
  loop
    moved := false;
    if direction = 1 or item.returned then
      perform 1 from public.products where id = item.id for update;
      if item.variant is not null then
        update public.product_variants set stock = stock + item.change
          where id = item.variant and active and stock + item.change >= 0;
      else
        update public.products set stock = stock + item.change
          where id = item.id and stock + item.change >= 0
            and not exists (select 1 from public.product_variants where product_id = item.id and active);
      end if;
      moved := found;
      if direction = -1 and not moved then raise exception 'not_enough_stock'; end if;
    end if;
    lines := lines || case when direction = 1 then item.line || jsonb_build_object('returned', moved) else item.line - 'returned' end;
  end loop;
  new.items := lines;
  return new;
end $$;
drop trigger if exists order_status_stock on public.orders;
create trigger order_status_stock before update of status on public.orders
  for each row execute function public.order_status_stock();

-- Figures for the admin overview. Cash is only counted once an order is delivered.
create or replace function public.admin_summary() returns jsonb
language sql stable set search_path = '' as $$
  select case when public.is_admin() or current_user = 'service_role' then jsonb_build_object(
    'new', (select count(*) from public.orders where status = 'new'),
    'confirmed', (select count(*) from public.orders where status = 'confirmed'),
    'shipped', (select count(*) from public.orders where status = 'shipped'),
    'orders_30', (select count(*) from public.orders where status <> 'cancelled' and created_at > now() - interval '30 days'),
    'delivered_30', (select count(*) from public.orders where status = 'delivered' and created_at > now() - interval '30 days'),
    'cash_30', (select coalesce(sum(total), 0) from public.orders where status = 'delivered' and created_at > now() - interval '30 days'),
    'products', (select count(*) from public.products where visible),
    'low', coalesce((select jsonb_agg(l) from (
      select p.id, p.name, coalesce(v.name, '') as option, coalesce(v.stock, p.stock) as stock
      from public.products p left join public.product_variants v on v.product_id = p.id and v.active
      where p.visible and coalesce(v.stock, p.stock) <= 3 order by 4, 2 limit 20) l), '[]')
  ) end
$$;

-- For the Telegram bot: what each chat is in the middle of, and the last message handled.
create table if not exists public.bot_chats (
  chat_id bigint primary key,
  last_update bigint not null default 0,
  step text not null default '',
  draft jsonb not null default '{}'
);
alter table public.bot_chats enable row level security;
revoke all on public.bot_chats from anon, authenticated;

-- Answers null if this message was just handled. Numbers are not always rising: Telegram
-- picks a new one after a quiet week.
create or replace function public.bot_begin(p_chat bigint, p_update bigint) returns jsonb
language sql security definer set search_path = '' as $$
  insert into public.bot_chats as b (chat_id, last_update) values (p_chat, p_update)
  on conflict (chat_id) do update set last_update = excluded.last_update where b.last_update <> excluded.last_update
  returning jsonb_build_object('step', b.step, 'draft', b.draft)
$$;

-- Sets a stock or price, or adds to a stock, without losing an order that arrives meanwhile.
create or replace function public.bot_change(p_id text, p_variant uuid, p_field text, p_value integer, p_add boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  target text := coalesce(p_id, (select product_id from public.product_variants where id = p_variant));
begin
  perform 1 from public.products where id = target for update;
  if p_variant is not null then
    update public.product_variants set
      stock = case when p_field <> 'stock' then stock when p_add then greatest(0, stock + p_value) else p_value end,
      price = case when p_field = 'price' then p_value else price end
    where id = p_variant and active;
  else
    update public.products set
      stock = case when p_field <> 'stock' then stock when p_add then greatest(0, stock + p_value) else p_value end,
      price = case when p_field = 'price' then p_value else price end
    where id = p_id and not exists (select 1 from public.product_variants where product_id = p_id and active);
  end if;
  return found;
end $$;
revoke all on function public.bot_begin(bigint, bigint), public.bot_change(text, uuid, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.bot_begin(bigint, bigint), public.bot_change(text, uuid, text, integer, boolean), public.admin_summary() to service_role;
grant select, update on public.bot_chats to service_role;
grant select, update (status) on public.orders to service_role;
grant update on public.product_variants to service_role;
grant execute on function public.is_admin() to service_role;

-- For scripts/samples.js, which adds and removes the sample products.
grant select, insert, delete on public.products, public.product_variants to service_role;
grant update on public.products to service_role;
grant select on public.categories to service_role;

revoke all on function public.place_order(jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb) to service_role;
revoke all on function public.track_order(text, text) from public, anon, authenticated;
grant execute on function public.track_order(text, text) to service_role;
revoke all on function public.order_alerted(text) from public, anon, authenticated;
grant execute on function public.order_alerted(text) to service_role;
revoke all on function public.save_product(jsonb), public.admin_summary(), public.order_key(jsonb) from public, anon;
grant execute on function public.save_product(jsonb), public.admin_summary() to authenticated;
revoke all on function public.storefront() from public;
grant execute on function public.storefront() to anon, authenticated;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Product photos: anyone can view them, only admins can upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists "Admins upload product photos" on storage.objects;
create policy "Admins upload product photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'products' and (select public.is_admin()));
