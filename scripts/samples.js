// npm run samples         adds the sample products
// npm run samples:remove  removes them and their photos, and nothing else
import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'

const NOTE = 'This is a sample product to show how the shop looks.'
const birr = (amount) => amount * 100

// The last one is shown first in the shop.
const samples = [
  { id: 'aroma-oils', name: 'Aroma oil set', category: 'Health', size: '3 × 30 ml', price: birr(3400), stock: 4, image: 'trio', about: 'Three aroma oils for winding down at home.', use: 'Add a few drops to a diffuser. Do not swallow.' },
  { id: 'charcoal-mask', name: 'Charcoal mask', category: 'Skin', size: '60 ml', price: birr(1200), stock: 0, image: 'mask', about: 'A rinse-off mask for a deeper weekly clean.', use: 'Spread a thin layer, leave for ten minutes, then rinse.' },
  { id: 'body-wash', name: 'Hand and body wash', category: 'Body', size: '300 ml', price: birr(950), stock: 18, image: 'pump', about: 'One gentle wash for the sink and the shower.', use: 'Lather on wet skin, then rinse.' },
  { id: 'body-lotion', name: 'Body lotion', category: 'Body', size: '200 ml', price: birr(1100), stock: 9, image: 'tube', about: 'A light lotion for everyday use.', use: 'Smooth over dry skin.' },
  { id: 'hair-oil', name: 'Hair oil', category: 'Hair', size: '30 ml', price: birr(1350), compare_price: birr(1600), stock: 12, image: 'oil', photos: ['trio', 'serum'], featured: true, about: 'A finishing oil for dry ends and extra shine.', use: 'Work a few drops through damp or dry ends.' },
  { id: 'scalp-scrub', name: 'Scalp scrub', category: 'Hair', size: '150 ml', price: birr(1250), stock: 6, image: 'mask', about: 'A weekly scrub for the scalp.', use: 'Massage into a wet scalp, then rinse well.' },
  { id: 'day-cream', name: 'Day cream', category: 'Skin', size: '50 ml', price: birr(1600), stock: 14, image: 'sun', photos: ['tube'], featured: true, about: 'A soft, light cream for every morning.', use: 'Smooth over face and neck after washing.' },
  {
    id: 'face-serum', name: 'Face serum', category: 'Skin', image: 'serum', photos: ['oil'], featured: true,
    about: 'A light daily serum that sinks in quickly.', use: 'Press two or three drops into clean, damp skin.',
    options: [['30 ml', birr(1850), 7], ['50 ml', birr(2600), 3], ['100 ml', birr(4400), 0]],
  },
]

const { VITE_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env
if (!url || !secret) stop('VITE_SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.')
const supabase = createClient(url, secret, { auth: { persistSession: false } })
const bucket = supabase.storage.from('products')

function stop(message) {
  console.error(message)
  process.exit(1)
}
const check = ({ data, error }) => (error ? stop(`Stopped: ${error.message}`) : data)

async function remove() {
  // Only these exact products. Their options go with them.
  const products = check(await supabase.from('products').delete().in('id', samples.map((s) => `sample-${s.id}`)).select('name'))
  const photos = check(await bucket.list('samples', { limit: 100 }))
  if (photos.length) check(await bucket.remove(photos.map((p) => `samples/${p.name}`)))
  return products.length
}

async function add() {
  await remove()
  const categories = check(await supabase.from('categories').select('name').order('position')).map((c) => c.name)
  if (!categories.length) stop('Add a category in Admin > Settings first.')

  const photo = (name) => bucket.getPublicUrl(`samples/${name}-1200.jpg`).data.publicUrl
  await Promise.all([...new Set(samples.flatMap((s) => [s.image, ...(s.photos ?? [])]))].flatMap((name) =>
    [['-1200', ''], ['-600', '-small']].map(async ([saved, local]) => {
      const file = await readFile(new URL(`./samples/${name}${local}.jpg`, import.meta.url))
      check(await bucket.upload(`samples/${name}${saved}.jpg`, file, { contentType: 'image/jpeg', cacheControl: '3600', upsert: true }))
    })))

  const start = Date.now()
  check(await supabase.from('products').insert(samples.map(({ options, ...s }, i) => ({
    size: '', compare_price: null, featured: false, ...s,
    id: `sample-${s.id}`,
    category: categories.includes(s.category) ? s.category : categories[0],
    price: options ? options[0][1] : s.price,
    stock: options ? 0 : s.stock,
    about: `${s.about}\n\n${NOTE}`,
    image: photo(s.image),
    photos: (s.photos ?? []).map(photo),
    created_at: new Date(start + i * 1000).toISOString(),
  }))))
  check(await supabase.from('product_variants').insert(samples.flatMap((s) =>
    (s.options ?? []).map(([name, price, stock], position) => ({ product_id: `sample-${s.id}`, name, price, stock, position })))))
  return samples.length
}

if (process.argv[2] === 'add') console.log(`Added ${await add()} sample products. Remove them with: npm run samples:remove`)
else if (process.argv[2] === 'remove') console.log(`Removed ${await remove()} sample products.`)
else stop('Use: npm run samples, or npm run samples:remove')
