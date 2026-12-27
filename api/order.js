import { createHmac } from 'node:crypto'
import { ethiopianPhone, MAX, payments, REFERENCE, shop } from '../src/shop.js'
import { allowedChats, orderMessage, telegram } from './_bot.js'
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
  const { city } = shop
  const address = clean(order.address, 300)
  const note = clean(order.note, 300)
  const payment = payments.find((p) => p.id === order.payment && p.active)
  const items = Array.isArray(order.items) ? order.items : []
  const goodItems = items.length > 0 && items.length <= 200
    && new Set(items.map((i) => `${i?.id}|${i?.variant ?? ''}`)).size === items.length
    && items.every((i) => typeof i?.id === 'string' && (!i.variant || (typeof i.variant === 'string' && UUID.test(i.variant))) && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= MAX)

  const delivery = order.delivery ? String(order.delivery) : ''

  // `website` is hidden from people, so only bots fill it in.
  if (order.website || !name || !phone || !address || !payment || !goodItems || !Number.isInteger(order.total) || typeof order.reference !== 'string' || !REFERENCE.test(order.reference) || (delivery && !UUID.test(delivery))) {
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
  if (!saved.alerted && await notify(supabase, reference)) {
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
async function notify(supabase, reference) {
  const chats = allowedChats()
  if (!process.env.TELEGRAM_BOT_TOKEN || !chats.length) return false
  const { data, error } = await supabase.from('orders').select('*').eq('reference', reference)
  if (error || !data.length) {
    console.error('Telegram alert not sent', reference, error?.message ?? 'order not found')
    return false
  }
  const { text, keys } = orderMessage(data[0], `New order ${reference}`)
  // Each person is sent their own copy, so one failure does not stop the others.
  const sent = await Promise.all(chats.map((chat) =>
    telegram('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: keys } })
      .then(() => true, (problem) => { console.error('Telegram alert not sent', reference, problem.message); return false })))
  return sent.includes(true)
}
