import assert from 'node:assert/strict'
import { test } from 'node:test'
import { details, open, save } from './database.js'

process.env.VITE_SUPABASE_URL = 'https://test.supabase.co/rest/v1/'
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'public'
process.env.SUPABASE_SECRET_KEY = 'secret'
process.env.TELEGRAM_BOT_TOKEN = 'token'
process.env.TELEGRAM_CHAT_ID = '1, 2'
const { POST: order } = await import('../api/order.js')
const { POST: track } = await import('../api/track.js')
const { GET: page } = await import('../api/page.js')
const { GET: sitemap } = await import('../api/sitemap.js')

// Sends the server's requests to the test database, and keeps Telegram messages.
function connect(s) {
  const messages = []
  globalThis.fetch = async (input, options = {}) => {
    const url = String(input.url ?? input)
    if (url.includes('api.telegram.org')) { messages.push(JSON.parse(options.body)); return Response.json({}, { status: s.telegram ?? 200 }) }
    if (url.endsWith('/index.html')) return new Response('<head><!--meta--><title>Cosmicz</title><!--/meta--></head>')
    try {
      if (url.endsWith('/rpc/storefront')) return Response.json((await s.visitor('select storefront() as r'))[0].r)
      const body = JSON.parse(options.body)
      if (url.endsWith('/rpc/place_order')) return Response.json((await s.server('select place_order($1) as r', [body.p]))[0].r)
      if (url.endsWith('/rpc/order_alerted')) { await s.server('select order_alerted($1)', [body.p_reference]); return Response.json(null) }
      if (url.endsWith('/rpc/track_order')) return Response.json((await s.server('select track_order($1, $2) as r', [body.p_reference, body.p_phone]))[0].r)
    } catch (error) { return Response.json({ code: 'P0001', message: error.message }, { status: 400 }) }
    throw new Error(`Unexpected request to ${url}`)
  }
  return messages
}
const send = async (handler, body, headers) => {
  const answer = await handler(new Request('https://shop/api', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }))
  return { status: answer.status, ...(await answer.json()) }
}

test('the order address checks, saves, alerts and tracks', async () => {
  const s = await open()
  await save(s)
  const messages = connect(s)
  const good = { ...details({ phone: '0911 234 567' }), website: '' }
  for (const bad of ['nope', 'null', { ...good, website: 'x' }, { ...good, name: ' ' }, { ...good, phone: '123' }, { ...good, payment: 'telebirr' }, { ...good, total: null }, { ...good, delivery: 'x' },
    { ...good, items: [null] }, { ...good, items: [] }, { ...good, items: [good.items[0], good.items[0]] }, { ...good, items: [{ id: 'serum', quantity: 21 }] }, { ...good, items: [{ id: 'serum', variant: 'x', quantity: 1 }] }, { ...good, reference: 'x' }]) {
    assert.equal((await send(order, bad)).status, 400, JSON.stringify(bad))
  }
  assert.equal((await send(order, { ...good, total: 1 })).error, 'price_changed')
  assert.equal(messages.length, 0)
  assert.equal((await send(order, { ...good, reference: ['CZ-AAAAAA'] })).status, 400)
  s.telegram = 500
  assert.deepEqual(await send(order, good, { 'x-real-ip': '1.2.3.4' }), { status: 200, reference: 'CZ-AAAAAA', total: 2000 })
  assert.equal((await send(order, good)).status, 200)
  s.telegram = 200
  assert.equal((await send(order, good)).status, 200)
  assert.equal((await send(order, good)).status, 200)
  assert.deepEqual(messages.map((m) => m.chat_id), ['1', '2', '1', '2', '1', '2'], 'a failed alert is sent again on a retry, a sent one is not')
  assert.match(messages[0].text, /2 × Serum \(30 ml\)[^]*delivery not included[^]*Cash on delivery\n\nBuyer\n\+251911234567\nAddis Ababa, Bole$/)
  const { source } = (await s.db.query('select source from orders')).rows[0]
  assert.match(source, /^[0-9a-f]{32}$/)

  const found = await send(track, { reference: 'cz-aaaaaa', phone: '0911234567' })
  assert.deepEqual([found.status, found.total, 'address' in found, 'name' in found], ['new', 2000, false, false])
  assert.equal((await send(track, { reference: 'CZ-AAAAAA', phone: '0911234568' })).status, 404)
  assert.equal((await send(track, {})).status, 400)
})

test('shared product links and the sitemap describe real products safely', async () => {
  const s = await open()
  await save(s, { name: 'Cream "A" <b>', about: '</script><script>alert(1)</script>' })
  await save(s, { id: 'hidden', visible: false })
  connect(s)
  const get = (id) => page(new Request(`https://shop/api/page?id=${id}`))
  const good = await get('serum')
  const html = await good.text()
  assert.equal(good.status, 200)
  assert.match(html, /<title>Cream &#34;A&#34; &#60;b&#62; \| Cosmicz<\/title>/)
  assert.ok(!html.includes('<script>alert'))
  assert.equal(JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]).offers.price, '10.00')
  assert.equal((await get('hidden')).status, 404)
  assert.equal((await get('nope')).status, 404)
  const map = await (await sitemap()).text()
  assert.ok(map.includes('/product/serum') && !map.includes('hidden') && !map.includes('/about'))
})
