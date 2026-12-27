import { createHmac } from 'node:crypto'
import { ethiopianPhone, MAX, money, payments, REFERENCE } from '../src/shop.js'
import { database, reply } from './_server.js'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const clean = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')

export async function POST(request) {
  let order
  try {
    const text = await request.text()
    if (text.length > 40_000) return reply(413, { error: 'invalid' })
    order = JSON.parse(text)
  } catch {
    return reply(400, { error: 'invalid' })
  }
  if (!order || typeof order !== 'object') return reply(400, { error: 'invalid' })

  const name = clean(order.name, 80)
  const phone = ethiopianPhone(order.phone)
  const city = clean(order.city, 60)
  const address = clean(order.address, 300)
  const note = clean(order.note, 300)
  const payment = payments.find((p) => p.id === order.payment && p.active)
  const items = Array.isArray(order.items) ? order.items : []
  const goodItems = items.length > 0 && items.length <= 200
    && new Set(items.map((i) => `${i?.id}|${i?.variant ?? ''}`)).size === items.length
    && items.every((i) => typeof i?.id === 'string' && (!i.variant || (typeof i.variant === 'string' && UUID.test(i.variant))) && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= MAX)

  const delivery = order.delivery ? String(order.delivery) : ''

  // `website` is hidden from people, so only bots fill it in.
  if (order.website || !name || !phone || !city || !address || !payment || !goodItems || !Number.isInteger(order.total) || typeof order.reference !== 'string' || !REFERENCE.test(order.reference) || (delivery && !UUID.test(delivery))) {
    return reply(400, { error: 'invalid' })
  }

  const supabase = database()
  if (!supabase) return reply(503, { error: 'not-configured' })

  // The database checks stock and works out the price itself. `total` is only what the
  // customer saw, so an order is refused if the price changed in the meantime.
  const { reference } = order
  let saved
  try {
    const { data, error } = await supabase.rpc('place_order', {
      p: { reference, name, phone, city, address, note, payment: payment.id, total: order.total, delivery, source: visitor(request), items: items.map(({ id, variant, quantity }) => ({ id, variant: variant || '', quantity })) },
    }).abortSignal(AbortSignal.timeout(8000))
    if (['sold_out', 'price_changed', 'reference_used', 'order_cancelled'].includes(error?.message)) return reply(409, { error: error.message })
    if (error?.message === 'too_many') return reply(429, { error: 'too_many' })
    if (error) throw error
    saved = data
  } catch (error) {
    console.error('Order not saved', reference, error.code ?? '', error.message)
    return reply(502, { error: 'not-saved' })
  }

  // The order is safe now. A Telegram problem must not make the customer order again.
  if (!saved.alerted && await notify({ reference, name, phone, city, address, note, payment, ...saved })) {
    const { error } = await supabase.rpc('order_alerted', { p_reference: reference })
    if (error) console.error('Alert not recorded', reference, error.message)
  }
  return reply(200, { reference, total: saved.total })
}

// Tells repeat visitors apart without storing their internet address.
function visitor(request) {
  const address = request.headers.get('x-real-ip')
  return address ? createHmac('sha256', process.env.SUPABASE_SECRET_KEY).update(address).digest('hex').slice(0, 32) : ''
}

// Answers whether anybody was told.
async function notify(order) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: ids = '' } = process.env
  const chats = ids.split(',').map((id) => id.trim()).filter(Boolean)
  if (!token || !chats.length) return false
  const message = [
    `New order ${order.reference}`, '',
    ...order.items.map((i) => `${i.quantity} × ${i.name}${i.size && ` (${i.size})`}: ${money(i.price * i.quantity)}`),
    order.delivery_name ? `Delivery, ${order.delivery_name}: ${money(order.delivery_fee)}` : null,
    `Total: ${money(order.total)}${order.delivery_name ? '' : ', delivery not included'}`,
    `Payment: ${order.payment.name}`, '',
    order.name, order.phone, `${order.city}, ${order.address}`, order.note && `Note: ${order.note}`,
  ].filter((line) => line !== null).join('\n').trim()
  // Each person is sent their own copy, so one failure does not stop the others.
  const sent = await Promise.all(chats.map((chat) => send(token, chat, message, order.reference)))
  return sent.includes(true)
}

async function send(token, chat, message, reference) {
  try {
    const sent = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: message.slice(0, 4000) }),
      signal: AbortSignal.timeout(5000),
    })
    if (!sent.ok) throw new Error(`Telegram answered ${sent.status}`)
    return true
  } catch (error) {
    console.error('Telegram alert not sent', reference, error.name === 'Error' ? error.message : error.name)
    return false
  }
}
