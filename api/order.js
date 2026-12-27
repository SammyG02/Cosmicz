import { ethiopianPhone, findProduct, MAX, money, payments } from '../src/shop.js'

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
  const lines = items.map((i) => ({ product: findProduct(i?.id), quantity: i?.quantity }))
  const goodLines = lines.length > 0
    && new Set(items.map((i) => i?.id)).size === lines.length
    && lines.every((l) => l.product && Number.isInteger(l.quantity) && l.quantity > 0 && l.quantity <= MAX)

  // `website` is hidden from people, so only bots fill it in.
  if (order.website || !name || !phone || !city || !address || !payment || !goodLines || !/^CZ-[A-Z0-9]{6}$/.test(order.reference)) {
    return reply(400, { error: 'invalid' })
  }

  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat } = process.env
  if (!token || !chat) return reply(503, { error: 'not-configured' })

  // Prices come from our own product list, never from the browser.
  const total = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0)
  const message = [
    `New order ${order.reference}`, '',
    ...lines.map((l) => `${l.quantity} × ${l.product.name} (${l.product.size}): ${money(l.product.price * l.quantity)}`),
    `Subtotal: ${money(total)}, delivery not included`,
    `Payment: ${payment.name}`, '',
    name, phone, `${city}, ${address}`, note && `Note: ${note}`,
  ].join('\n').trim()

  try {
    const sent = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: message }),
      signal: AbortSignal.timeout(8000),
    })
    if (!sent.ok) throw new Error(`Telegram answered ${sent.status}`)
  } catch (error) {
    console.error('Order not delivered', order.reference, error.name === 'Error' ? error.message : error.name)
    return reply(502, { error: 'not-delivered' })
  }
  return reply(200, { reference: order.reference })
}
