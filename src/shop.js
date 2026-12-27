// Everything the shop owner is likely to change lives in this file.
// Products, photos and prices below are SAMPLES. Photos go in public/images.

export const shop = {
  name: 'Cosmicz',
  locale: 'en-US',
  currency: 'USD',
}

export const categories = ['Skin', 'Hair', 'Body', 'Health']

// `price` is in the smallest unit of the currency (2400 = $24.00).
export const products = [
  { id: 'face-serum', name: 'Face serum', category: 'Skin', size: '30 ml', price: 2400, image: 'serum.jpg', about: 'A light daily serum that sinks in quickly and sits well under cream or makeup.', use: 'Press two or three drops into clean, damp skin.' },
  { id: 'sun-cream', name: 'Sun cream SPF 50', category: 'Skin', size: '50 ml', price: 1900, image: 'sun.jpg', about: 'High-protection face cream with a dry finish.', use: 'Apply generously before going outside. Reapply every two hours.' },
  { id: 'hand-body-wash', name: 'Hand and body wash', category: 'Body', size: '300 ml', price: 1400, image: 'pump.jpg', about: 'One gentle wash for the sink and the shower.', use: 'Lather on wet skin, then rinse.' },
  { id: 'charcoal-mask', name: 'Charcoal mask', category: 'Skin', size: '60 ml', price: 1600, image: 'mask.jpg', about: 'A rinse-off charcoal mask for a deeper weekly clean.', use: 'Spread a thin layer, leave for ten minutes, then rinse.' },
  { id: 'day-cream', name: 'Day cream', category: 'Skin', size: '50 ml', price: 2100, image: 'tube.jpg', about: 'A soft, light cream for every morning.', use: 'Smooth over face and neck after washing.' },
  { id: 'hair-oil', name: 'Hair oil', category: 'Hair', size: '30 ml', price: 1800, image: 'oil.jpg', about: 'A finishing oil for dry ends and extra shine.', use: 'Work a few drops through damp or dry ends.' },
  { id: 'oil-set', name: 'Aroma oil set', category: 'Health', size: '3 × 30 ml', price: 4500, image: 'trio.jpg', about: 'Three aroma oils for winding down at home.', use: 'Add a few drops to a diffuser. Do not swallow.' },
]

export const findProduct = (id) => products.find((p) => p.id === id)

const formatter = new Intl.NumberFormat(shop.locale, { style: 'currency', currency: shop.currency, trailingZeroDisplay: 'stripIfInteger' })
const unit = 10 ** formatter.resolvedOptions().maximumFractionDigits
export const money = (amount) => formatter.format(amount / unit)
