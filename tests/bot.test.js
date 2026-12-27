import assert from 'node:assert/strict'
import { test } from 'node:test'
import { open, place, save, stock } from './database.js'
import { connect } from './internet.js'

Object.assign(process.env, {
  VITE_SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SECRET_KEY: 'secret', TELEGRAM_BOT_TOKEN: 'token', TELEGRAM_CHAT_ID: '1, 2',
})
const { botSecret } = await import('../api/_bot.js')
const { POST } = await import('../api/telegram.js')

let number = 100
async function start() {
  const s = await open()
  const internet = connect(s)
  const post = (body, secret = botSecret()) => POST(new Request('https://shop/api/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': secret }, body: JSON.stringify(body) }))
  const chat = (id) => ({ id, type: 'private' })
  const last = () => internet.messages.at(-1)
  const buttons = () => (last().reply_markup?.inline_keyboard ?? []).flat()
  return {
    s, ...internet, post, last, buttons,
    type: (text, id = 1) => post({ update_id: ++number, message: { message_id: 1, chat: chat(id), text } }),
    photo: (caption) => post({ update_id: ++number, message: { message_id: 1, chat: chat(1), caption, photo: [{ file_id: 'a', width: 320, height: 240 }, { file_id: 'b', width: 800, height: 600 }, { file_id: 'c', width: 1280, height: 960 }] } }),
    async tap(text) {
      const found = buttons().find((b) => b.text === text)
      assert.ok(found, `no button “${text}” in ${JSON.stringify(buttons().map((b) => b.text))}`)
      assert.ok(Buffer.byteLength(found.callback_data) <= 64, 'Telegram allows 64 bytes')
      await this.press(found.callback_data)
    },
    press: (data, id = 1) => post({ update_id: ++number, callback_query: { id: 'q', data, message: { message_id: 5, chat: chat(id) } } }),
    toast: () => internet.calls.filter((c) => c.method === 'answerCallbackQuery').at(-1)?.text,
  }
}

test('only Telegram and the owners can use the bot', async () => {
  const b = await start()
  await save(b.s)
  assert.equal((await b.post({ update_id: 1 }, 'wrong')).status, 401)
  assert.equal((await b.post({ update_id: 1 }, '')).status, 401)
  await b.press('s+1:serum', 99)
  assert.deepEqual(await stock(b.s), { serum: 5 })
  await b.type('Orders', 99)
  assert.match(b.last().text, /Your chat ID is 99/)
  for (const who of [b.s.visitor, b.s.other, b.s.admin]) {
    await assert.rejects(who('select * from bot_chats'))
    await assert.rejects(who(`select bot_change('serum', null, 'stock', 1, true)`))
    await assert.rejects(who('select bot_begin(1, 1)'))
  }
})

test('stock, price and visibility are changed with buttons', async () => {
  const b = await start()
  await save(b.s)
  await b.type('/start')
  assert.deepEqual(b.last().reply_markup.keyboard.flat().map((k) => k.text), ['Orders', 'Products', 'Add product', 'Summary'])
  await b.type('Products')
  await b.tap('Serum: 5 in stock')
  await b.tap('+10')
  assert.match(b.last().text, /15 in stock/)
  await b.tap('−1')
  assert.equal((await stock(b.s)).serum, 14)
  const again = { update_id: number, callback_query: { id: 'q', data: 's+10:serum', message: { message_id: 5, chat: { id: 1 } } } }
  await b.post(again)
  assert.equal((await stock(b.s)).serum, 14, 'a message Telegram repeats is ignored')
  await b.tap('Set stock')
  await b.type('lots')
  assert.match(b.last().text, /whole number/)
  await b.type('0')
  assert.equal((await stock(b.s)).serum, 0)
  await b.tap('−1')
  assert.equal((await stock(b.s)).serum, 0)
  await b.tap('Set price')
  await b.type('1,850.50 birr')
  await b.tap('Hide from shop')
  assert.deepEqual((await b.s.admin('select price, visible from products'))[0], { price: 185050, visible: false })
  await b.tap('Show in shop')
  await b.type('ser')
  assert.equal(b.buttons()[0].text, 'Serum: sold out')
  await b.type('constructor')
  assert.match(b.last().text, /Nothing found/)
})

test('options have their own buttons', async () => {
  const b = await start()
  await save(b.s, { variants: [{ name: 'Red', price: 900, stock: 2 }, { name: 'Pink', price: 1200, stock: 3 }] })
  await b.press('s+10:serum')
  assert.equal(b.toast(), 'Could not be changed')
  await b.tap('Change Red')
  await b.tap('+1')
  await b.tap('Set price')
  await b.type('8')
  assert.deepEqual(await stock(b.s), { serum: 6, Red: 3, Pink: 3 })
  assert.equal((await b.s.visitor('select price from products'))[0].price, 800)
  await b.tap('Back')
  assert.match(b.last().text, /Red: .*3 in stock/)
})

test('an order is moved along, cancelled and reopened', async () => {
  const b = await start()
  await save(b.s)
  await place(b.s, { note: '<b>Call</b> & ring' })
  await b.type('Orders')
  await b.tap(b.buttons()[0].text)
  assert.match(b.last().text, /&#60;b&#62;Call/)
  const early = b.buttons().find((k) => k.text === 'Confirm').callback_data
  await b.tap('Confirm')
  await b.tap('On the way')
  await b.press(early)
  assert.equal(b.toast(), 'This order was already changed')
  await b.tap('Cancel order')
  await b.tap('No, keep it')
  await b.tap('Cancel order')
  await b.tap('Yes, cancel it')
  assert.equal((await stock(b.s)).serum, 5)
  await b.tap('Reopen')
  assert.equal((await stock(b.s)).serum, 3)
  await b.tap('Confirm')
  await b.tap('On the way')
  await b.tap('Delivered and paid')
  await b.type('Summary')
  assert.match(b.last().text, /Delivered: 1\nCash from delivered orders: ETB.20/)
  await b.tap('Serum: 3')
  await b.type('cz-aaaaaa')
  assert.match(b.last().text, /Order CZ-AAAAAA/)
})

test('a product is added by answering questions', async () => {
  const b = await start()
  await b.type('Add product')
  await b.type('hello')
  assert.match(b.last().text, /photo/)
  await b.photo()
  await b.photo()
  await b.type('Rose <lip> balm')
  assert.match(b.last().text, /Rose &#60;lip&#62; balm/)
  await b.tap('Body')
  await b.type('free')
  assert.match(b.last().text, /only the price/)
  await b.type('450')
  await b.type('12')
  await b.type('Soft and simple.')
  await b.tap('Add to shop')
  await b.press('publish')
  const products = await b.s.visitor('select * from products')
  assert.equal(products.length, 1)
  const [p] = products
  assert.deepEqual([p.name, p.category, p.price, p.stock, p.about, p.photos.length], ['Rose <lip> balm', 'Body', 45000, 12, 'Soft and simple.', 1])
  assert.match(p.image, /-1200\.jpg$/)
  assert.equal(b.files.length, 4)

  await b.photo('Hand cream')
  await b.tap('Skin')
  await b.tap('Stop')
  await b.press('publish')
  assert.equal((await b.s.visitor('select * from products')).length, 1)
  await b.photo('Hand cream')
  await b.type('Products')
  assert.match(b.last().text, /Products/, 'the menu always works')
})
