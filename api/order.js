import { createClient } from '@supabase/supabase-js'
import { ethiopianPhone, MAX, money, payments } from '../src/shop.js'

const reply = (status, body) => Response.json(body, { status })
const clean = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')

export async function POST(request) {
  let order
  try {
    const text = await request.text()
    if (text.length > 10_000) return reply(413, { error: 'invalid' })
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
    && new Set(items.map((i) => i?.id)).size === items.length
    && items.every((i) => typeof i?.id === 'string' && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= MAX)

  // `website` is hidden from people, so only bots fill it in.
  if (order.website || !name || !phone || !city || !address || !payment || !goodItems || !Number.isInteger(order.total) || !/^CZ-[A-Z0-9]{6}$/.test(order.reference)) {
    return reply(400, { error: 'invalid' })
  }

  const { VITE_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env
  if (!url || !secret) return reply(503, { error: 'not-configured' })

  // The database checks stock and works out the price itself. `total` is only what the
  // customer saw, so an order is refused if the price changed in the meantime.
  const { reference } = order
  let saved
  try {
    const supabase = createClient(url.trim().replace(/\/(rest\/v1\/?)?$/, ''), secret.trim(), { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await supabase.rpc('place_order', {
      p: { reference, name, phone, city, address, note, payment: payment.id, total: order.total, items: items.map(({ id, quantity }) => ({ id, quantity })) },
    }).abortSignal(AbortSignal.timeout(8000))
    if (['sold_out', 'price_changed', 'reference_used'].includes(error?.message)) return reply(409, { error: error.message })
    if (error) throw error
    saved = data
  } catch (error) {
    console.error('Order not saved', reference, error.code ?? '', error.message)
    return reply(502, { error: 'not-saved' })
  }

  // The order is safe now. A Telegram problem must not make the customer order again.
  if (!saved.repeat) await notify({ reference, name, phone, city, address, note, payment, ...saved })
  return reply(200, { reference, total: saved.total })
}

async function notify(order) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: ids = '' } = process.env
  const chats = ids.split(',').map((id) => id.trim()).filter(Boolean)
  if (!token || !chats.length) return
  const message = [
    `New order ${order.reference}`, '',
    ...order.items.map((i) => `${i.quantity} × ${i.name}${i.size && ` (${i.size})`}: ${money(i.price * i.quantity)}`),
    `Subtotal: ${money(order.total)}, delivery not included`,
    `Payment: ${order.payment.name}`, '',
    order.name, order.phone, `${order.city}, ${order.address}`, order.note && `Note: ${order.note}`,
  ].join('\n').trim()
  // Each person is sent their own copy, so one failure does not stop the others.
  await Promise.all(chats.map((chat) => send(token, chat, message, order.reference)))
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
  } catch (error) {
    console.error('Telegram alert not sent', reference, error.name === 'Error' ? error.message : error.name)
  }
}
