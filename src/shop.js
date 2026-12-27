// Shop settings. Real products are managed at /admin and stored in Supabase.

export const shop = {
  name: 'Cosmicz',
  locale: 'en-ET',
  currency: 'ETB',
}

// Set `active: true` only once that payment method really works.
export const payments = [
  { id: 'cash', name: 'Cash on delivery', active: true },
  { id: 'telebirr', name: 'Telebirr', active: false },
  { id: 'cbe-birr', name: 'CBE Birr', active: false },
  { id: 'card', name: 'Bank card', active: false },
]

export const categories = ['Skin', 'Hair', 'Body', 'Health']

// Shown only until Supabase is connected.
// `price` is in the smallest unit of the currency (185000 = 1,850 birr).
export const samples = [
  { id: 'face-serum', name: 'Face serum', category: 'Skin', size: '30 ml', price: 185000, stock: 20, image: '/images/serum.jpg', about: 'A light daily serum that sinks in quickly and sits well under cream or makeup.', use: 'Press two or three drops into clean, damp skin.' },
  { id: 'sun-cream', name: 'Sun cream SPF 50', category: 'Skin', size: '50 ml', price: 145000, stock: 20, image: '/images/sun.jpg', about: 'High-protection face cream with a dry finish.', use: 'Apply generously before going outside. Reapply every two hours.' },
  { id: 'hand-body-wash', name: 'Hand and body wash', category: 'Body', size: '300 ml', price: 95000, stock: 20, image: '/images/pump.jpg', about: 'One gentle wash for the sink and the shower.', use: 'Lather on wet skin, then rinse.' },
  { id: 'charcoal-mask', name: 'Charcoal mask', category: 'Skin', size: '60 ml', price: 120000, stock: 20, image: '/images/mask.jpg', about: 'A rinse-off charcoal mask for a deeper weekly clean.', use: 'Spread a thin layer, leave for ten minutes, then rinse.' },
  { id: 'day-cream', name: 'Day cream', category: 'Skin', size: '50 ml', price: 160000, stock: 20, image: '/images/tube.jpg', about: 'A soft, light cream for every morning.', use: 'Smooth over face and neck after washing.' },
  { id: 'hair-oil', name: 'Hair oil', category: 'Hair', size: '30 ml', price: 135000, stock: 20, image: '/images/oil.jpg', about: 'A finishing oil for dry ends and extra shine.', use: 'Work a few drops through damp or dry ends.' },
  { id: 'oil-set', name: 'Aroma oil set', category: 'Health', size: '3 × 30 ml', price: 340000, stock: 20, image: '/images/trio.jpg', about: 'Three aroma oils for winding down at home.', use: 'Add a few drops to a diffuser. Do not swallow.' },
]

// Most of one product allowed in an order.
export const MAX = 20

const formatter = new Intl.NumberFormat(shop.locale, { style: 'currency', currency: shop.currency, trailingZeroDisplay: 'stripIfInteger' })
export const unit = 10 ** formatter.resolvedOptions().maximumFractionDigits
export const money = (amount) => formatter.format(amount / unit)

// Accepts 0911 234 567, 0711..., +251 911..., 251911... and returns +2519XXXXXXXX, or null.
export function ethiopianPhone(text) {
  const match = String(text).replace(/[\s()-]/g, '').match(/^(?:\+?251|0)([79]\d{8})$/)
  return match ? `+251${match[1]}` : null
}
