// Runs supabase/setup.sql in a throwaway Postgres, with the parts of Supabase it relies on.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

export const ADMIN = '11111111-1111-1111-1111-111111111111'
export const OTHER = '22222222-2222-2222-2222-222222222222'
export const setup = readFileSync(new URL('../supabase/setup.sql', import.meta.url), 'utf8')

// Preparing a database is slow, so each test gets a copy of one that is ready.
const ready = new Map()
export async function open(first = setup) {
  if (!ready.has(first)) ready.set(first, prepare(first))
  const db = await (await ready.get(first)).clone()
  const as = (role, user) => (query, values = []) => db.transaction(async (t) => {
    await t.query(`select set_config('request.uid', $1, true)`, [user ?? ''])
    await t.exec(`set local role ${role}`)
    return (await t.query(query, values)).rows
  })
  return { db, as, visitor: as('anon'), admin: as('authenticated', ADMIN), other: as('authenticated', OTHER), server: as('service_role') }
}

async function prepare(first) {
  const db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant usage on schema public, auth, storage to anon, authenticated, service_role;
    grant all on storage.objects to anon, authenticated;
    -- The most open defaults a project can have: the script must still lock things down.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    insert into auth.users values ('${ADMIN}', 'admin@example.com'), ('${OTHER}', 'other@example.com');`)
  await db.exec(first)
  await db.exec(`insert into public.admins values ('${ADMIN}')`)
  return db
}

export const product = (values = {}) => ({
  id: 'serum', name: 'Serum', category: 'Skin', size: '30 ml', price: 1000, compare_price: null, stock: 5, stock_was: null,
  image: 'https://x/a.jpg', photos: [], about: 'Good', use: '', featured: false, visible: true, variants: [], ...values,
})
export const save = (s, values) => s.admin('select save_product($1)', [product(values)])
export const stock = async (s) => Object.fromEntries((await s.db.query('select id, stock from products union all select name, stock from product_variants where active')).rows.map((r) => [r.id, r.stock]))
export const details = (values = {}) => ({
  reference: 'CZ-AAAAAA', name: 'Buyer', phone: '+251911234567', city: 'Addis Ababa', address: 'Bole', note: '', payment: 'cash',
  total: 2000, delivery: '', source: '', items: [{ id: 'serum', variant: '', quantity: 2 }], ...values,
})
export const place = async (s, values) => (await s.server('select place_order($1) as r', [details(values)]))[0].r
