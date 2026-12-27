// Settings that rarely change. Products, categories, delivery and shop details are
// managed at /admin and stored in Supabase.

export const shop = {
  name: 'Cosmicz',
  url: 'https://cosmicz.vercel.app',
  locale: 'en-ET',
  currency: 'ETB',
  // The only city we deliver to.
  city: 'Addis Ababa',
}

// Set `active: true` only once that payment method really works.
export const payments = [
  { id: 'cash', name: 'Cash on delivery', active: true },
  { id: 'telebirr', name: 'Telebirr', active: false },
  { id: 'cbe-birr', name: 'CBE Birr', active: false },
  { id: 'card', name: 'Bank card', active: false },
]

// Each page appears once its text is filled in at /admin/settings.
export const infoPages = { about: 'About us', delivery: 'Delivery', returns: 'Returns', privacy: 'Privacy' }

export const statuses = { new: 'New', confirmed: 'Confirmed', shipped: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' }

// Most of one product allowed in an order.
export const MAX = 20

export const REFERENCE = /^CZ-[A-Z0-9]{6}$/

// Prices are whole numbers in the smallest unit of the currency (185000 = 1,850 birr).
const formatter = new Intl.NumberFormat(shop.locale, { style: 'currency', currency: shop.currency, trailingZeroDisplay: 'stripIfInteger' })
export const unit = 10 ** formatter.resolvedOptions().maximumFractionDigits
export const money = (amount) => formatter.format(amount / unit)
export const date = new Intl.DateTimeFormat(shop.locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Addis_Ababa' })

// Accepts 0911 234 567, 0711..., +251 911..., 251911... and returns +2519XXXXXXXX, or null.
export function ethiopianPhone(text) {
  const match = String(text).replace(/[\s()-]/g, '').match(/^(?:\+?251|0)([79]\d{8})$/)
  return match ? `+251${match[1]}` : null
}
