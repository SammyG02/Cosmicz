import { createHmac, randomUUID } from 'node:crypto'
import { date, money, shop, statuses, unit } from '../src/shop.js'
import { escape } from './_server.js'

// The shop manager inside Telegram. Everything works with buttons. The only things to type
// are answers to a question, or a word to search for.

const PAGE = 8
const MOST_PHOTOS = 6
const menu = {
  keyboard: [[{ text: 'Orders' }, { text: 'Products' }], [{ text: 'Add product' }, { text: 'Summary' }]],
  resize_keyboard: true, is_persistent: true,
}
const button = (text, data) => ({ text, callback_data: data })
const rows = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size))
const newId = (name) =>
  `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45) || 'product'}-${randomUUID().slice(0, 5)}`

export const allowedChats = () => (process.env.TELEGRAM_CHAT_ID ?? '').split(',').map((id) => id.trim()).filter(Boolean)

// Telegram sends this back with every message, which proves that it comes from Telegram.
export const botSecret = () =>
  createHmac('sha256', process.env.SUPABASE_SECRET_KEY).update(`telegram:${process.env.TELEGRAM_BOT_TOKEN}`).digest('hex')

export async function telegram(method, body) {
  const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
  })
  const answer = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(`Telegram ${method} answered ${response.status} ${answer.description ?? ''}`)
  return answer.result
}

const next = { new: ['confirmed', 'Confirm'], confirmed: ['shipped', 'On the way'], shipped: ['delivered', 'Delivered and paid'] }

export function orderMessage(order, title = `Order ${order.reference}`) {
  const text = [
    `<b>${escape(title)}</b>`, `${statuses[order.status]}, ${escape(date.format(new Date(order.created_at)))}`, '',
    ...order.items.map((i) => escape(`${i.quantity} × ${i.name}${i.size ? ` (${i.size})` : ''}: ${money(i.price * i.quantity)}`)),
    order.delivery_name ? escape(`Delivery, ${order.delivery_name}: ${money(order.delivery_fee)}`) : null,
    `<b>Total: ${escape(money(order.total))}</b>${order.delivery_name ? '' : ', delivery not included'}`, 'Cash on delivery', '',
    escape(order.name), escape(order.phone), escape(`${order.city}, ${order.address}`), order.note ? escape(`Note: ${order.note}`) : null,
  ].filter((line) => line !== null).join('\n')
  const step = next[order.status]
  const keys = []
  if (step) keys.push([button(step[1], `os:${order.reference}:${step[0]}`), button('Cancel order', `oc:${order.reference}`)])
  if (order.status === 'cancelled') keys.push([button('Reopen', `os:${order.reference}:new`)])
  keys.push([button('All orders', 'orders')])
  return { text, keys }
}

export function createBot(db) {
  const must = ({ data, error }) => { if (error) throw new Error(error.message); return data }

  async function handle(update) {
    const tap = update.callback_query
    const message = tap?.message ?? update.message
    if (!message?.chat) return
    const chat = message.chat.id
    if (!allowedChats().includes(String(chat))) {
      if (tap) await telegram('answerCallbackQuery', { callback_query_id: tap.id })
      else if (message.chat.type === 'private') await telegram('sendMessage', { chat_id: chat, text: `This bot is for the owners of ${shop.name}.\n\nYour chat ID is ${chat}. To use the bot, an owner has to add this number.` })
      return
    }
    // Telegram repeats a message if an answer is slow. The second one must not add stock again.
    const state = must(await db.rpc('bot_begin', { p_chat: chat, p_update: update.update_id }))
    if (!state) return

    const say = (text, keys, extra) => telegram('sendMessage', {
      chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true },
      reply_markup: keys ? { inline_keyboard: keys } : message.chat.type === 'private' ? menu : undefined, ...extra,
    })
    // Changes the message whose button was pressed, so the chat does not fill up.
    const show = async (text, keys, extra) => {
      if (!tap) return say(text, keys, extra)
      try {
        await telegram('editMessageText', { chat_id: chat, message_id: message.message_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: keys ?? [] }, ...extra })
      } catch (error) {
        if (!/not modified/.test(error.message)) await say(text, keys, extra)
      }
    }
    const remember = async (step, draft = {}) => must(await db.from('bot_chats').update({ step, draft }).eq('chat_id', chat))
    const ask = async (step, draft, text, keys = []) => {
      await remember(step, draft)
      await say(text, [...keys, [button('Stop', 'stop')]])
    }
    let toast

    const screens = {
      async orders() {
        const orders = must(await db.from('orders').select('reference,status,name,total').in('status', ['new', 'confirmed', 'shipped']).order('created_at', { ascending: false }).limit(20))
        await show(orders.length ? '<b>Orders to do</b>\nTap one to open it.' : 'No orders to do right now.',
          [...orders.map((o) => [button(`${statuses[o.status]}: ${o.name}, ${money(o.total)}`, `o:${o.reference}`)]), [button('Refresh', 'orders')]])
      },
      async order(reference) {
        const [order] = must(await db.from('orders').select('*').eq('reference', reference))
        if (!order) return show('That order does not exist.', [[button('All orders', 'orders')]])
        const { text, keys } = orderMessage(order)
        await show(text, keys)
      },
      async products(page = 0, search = '') {
        let query = db.from('products').select('id,name,stock,visible', { count: 'exact' })
        if (search) query = query.ilike('name', `%${search.replace(/[%_\\]/g, '')}%`)
        const { data, error, count } = await query.order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
        if (error) throw new Error(error.message)
        const list = data.map((p) => [button(`${p.name}: ${p.stock ? `${p.stock} in stock` : 'sold out'}${p.visible ? '' : ', hidden'}`, `p:${p.id}`)])
        if (search) return show(data.length ? `<b>Found “${escape(search)}”</b>` : `Nothing found for “${escape(search)}”.`, [...list, [button('All products', 'pp:0')]])
        const turn = [page > 0 && button('Back', `pp:${page - 1}`), (page + 1) * PAGE < count && button('More', `pp:${page + 1}`)].filter(Boolean)
        await show(count ? `<b>Products</b> (${count})\nTap one to change it, or type a name to search.` : 'There are no products yet.',
          [...list, ...(turn.length ? [turn] : []), [button('Add product', 'add')]])
      },
      async product(id) {
        const [p] = must(await db.from('products').select('*').eq('id', id))
        if (!p) return show('That product does not exist.', [[button('All products', 'pp:0')]])
        const options = must(await db.from('product_variants').select('*').eq('product_id', id).eq('active', true).order('position'))
        const text = [
          `<b>${escape(p.name)}</b>`, escape([p.category, p.size].filter(Boolean).join(', ')),
          ...(options.length ? options.map((o) => escape(`${o.name}: ${money(o.price)}, ${o.stock} in stock`)) : [escape(money(p.price)), `${p.stock} in stock`]),
          p.visible ? 'Showing in the shop' : 'Hidden from the shop',
        ].join('\n')
        await show(text, [
          ...(options.length
            ? options.map((o) => [button(`Change ${o.name}`, `v:${o.id}`)])
            : [[button('−1', `s-1:${id}`), button('+1', `s+1:${id}`), button('+10', `s+10:${id}`)], [button('Set stock', `ss:${id}`), button('Set price', `sp:${id}`)]]),
          [button(p.visible ? 'Hide from shop' : 'Show in shop', `${p.visible ? 'hide' : 'see'}:${id}`), { text: 'Open in shop', url: `${shop.url}/product/${id}` }],
          [button('All products', 'pp:0')],
        ], { link_preview_options: { url: p.image, show_above_text: true, prefer_large_media: true } })
      },
      async option(id) {
        const [o] = must(await db.from('product_variants').select('*').eq('id', id))
        if (!o?.active) return show('That option does not exist any more.', [[button('All products', 'pp:0')]])
        const [p] = must(await db.from('products').select('name').eq('id', o.product_id))
        await show(`<b>${escape(`${p.name}, ${o.name}`)}</b>\n${escape(money(o.price))}\n${o.stock} in stock`, [
          [button('−1', `v-1:${id}`), button('+1', `v+1:${id}`), button('+10', `v+10:${id}`)],
          [button('Set stock', `vs:${id}`), button('Set price', `vp:${id}`)],
          [button('Back', `p:${o.product_id}`)],
        ])
      },
      async summary() {
        const s = must(await db.rpc('admin_summary'))
        await show([
          '<b>Summary</b>', `New, to call: ${s.new}`, `Confirmed, to send: ${s.confirmed}`, `On the way: ${s.shipped}`, '',
          '<b>Last 30 days</b>', `Orders: ${s.orders_30}`, `Delivered: ${s.delivered_30}`, `Cash from delivered orders: ${escape(money(s.cash_30))}`,
          ...(s.low.length ? ['', '<b>Running low</b>', 'Tap one to add stock.'] : []),
        ].join('\n'), [...s.low.slice(0, 10).map((l) => [button(`${l.name}${l.option ? `, ${l.option}` : ''}: ${l.stock || 'sold out'}`, `p:${l.id}`)]), [button('Refresh', 'summary')]])
      },
    }

    async function change(field, target, isOption, value, add) {
      const done = must(await db.rpc('bot_change', { p_id: isOption ? null : target, p_variant: isOption ? target : null, p_field: field, p_value: value, p_add: add }))
      toast = done ? 'Saved' : 'Could not be changed'
      await screens[isOption ? 'option' : 'product'](target)
    }

    async function setStatus(reference, status) {
      const [order] = must(await db.from('orders').select('status').eq('reference', reference))
      // Only the step that follows is allowed, so an old button cannot undo anything.
      const allowed = order && (next[order.status]?.[0] === status || (status === 'cancelled' && next[order.status]) || (status === 'new' && order.status === 'cancelled'))
      if (!allowed) toast = 'This order was already changed'
      else {
        const { data, error } = await db.from('orders').update({ status }).eq('reference', reference).eq('status', order.status).select('items')
        if (error && error.message !== 'not_enough_stock') throw new Error(error.message)
        toast = error ? 'Not enough stock to reopen it' : !data.length ? 'This order was already changed'
          : status !== 'cancelled' ? `Now: ${statuses[status]}`
            : data[0].items.some((i) => i.returned === false) ? 'Cancelled. Some items could not be put back in stock, please check them.' : 'Cancelled. The items are back in stock.'
      }
      await screens.order(reference)
    }

    // Adding a product, one question at a time.
    async function savePhoto(sizes) {
      const bySize = [...sizes].sort((a, b) => a.width * a.height - b.width * b.height)
      const large = bySize.at(-1)
      const small = bySize.find((s) => Math.max(s.width, s.height) >= 700) ?? large
      const name = randomUUID()
      const bucket = db.storage.from('products')
      await Promise.all([[large, 1200], [small, 600]].map(async ([size, width]) => {
        const { file_path: path } = await telegram('getFile', { file_id: size.file_id })
        const file = await fetch(`https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${path}`, { signal: AbortSignal.timeout(15000) })
        if (!file.ok) throw new Error(`Photo answered ${file.status}`)
        must(await bucket.upload(`${name}-${width}.jpg`, await file.arrayBuffer(), { contentType: 'image/jpeg', cacheControl: '31536000' }))
      }))
      return bucket.getPublicUrl(`${name}-1200.jpg`).data.publicUrl
    }
    const preview = async (draft) => {
      await remember('ready', draft)
      await say(`<b>${escape(draft.name)}</b>\n${escape(draft.category)}\n${escape(money(draft.price))}\n${draft.stock} in stock${draft.about ? `\n\n${escape(draft.about)}` : ''}\n\nAdd it to the shop?`,
        [[button('Add to shop', 'publish')], [button('Stop', 'stop')]], { link_preview_options: { url: draft.photos[0], show_above_text: true, prefer_large_media: true } })
    }
    const number = (text) => {
      const clean = String(text).replace(/birr|etb|br|[,\s]/gi, '')
      return /^\d+(\.\d{1,2})?$/.test(clean) ? Number(clean) : NaN
    }

    async function answer(text) {
      const { step, draft } = state
      if (message.photo) {
        if (step === 'name' && draft.photos.length < MOST_PHOTOS) {
          await remember('name', { ...draft, photos: [...draft.photos, await savePhoto(message.photo)] })
          return say(`Added photo ${draft.photos.length + 1}. Send another one, or type the product’s name.`, [[button('Stop', 'stop')]])
        }
        if (step && step !== 'photo') return say('I have your photo already. Please answer the question above, or press Stop.', [[button('Stop', 'stop')]])
        // A photo sent out of nowhere starts a new product too.
        const caption = (message.caption ?? '').trim().slice(0, 80)
        const photos = [await savePhoto(message.photo)]
        if (caption) return askCategory({ photos, name: caption })
        return ask('name', { photos }, 'Nice photo. <b>What is the product called?</b>\nYou can also send more photos first.')
      }
      if (step === 'photo') return ask('photo', {}, message.document ? 'Please send it as a photo, not as a file.' : 'First send a <b>photo</b> of the product.')
      if (!text) return say('Please send text, or press a button.')
      if (step === 'name') return askCategory({ ...draft, name: text.slice(0, 80) })
      if (step === 'category') return askCategory(draft)
      if (step === 'price' || step === 'set-price') {
        const price = Math.round(number(text) * unit)
        if (!(price > 0 && price <= 1_000_000 * unit)) return ask(step, draft, 'Please type only the price in birr, such as <b>1850</b>.')
        if (step === 'price') return ask('stock', { ...draft, price }, '<b>How many do you have?</b>')
        await remember('')
        return change('price', draft.target, draft.isOption, price, false)
      }
      if (step === 'stock' || step === 'set-stock') {
        const stock = number(text)
        if (!(Number.isInteger(stock) && stock <= 100_000)) return ask(step, draft, 'Please type a whole number, such as <b>12</b>.')
        if (step === 'stock') return ask('about', { ...draft, stock }, '<b>Describe it in a sentence or two.</b>', [[button('Skip', 'skip')]])
        await remember('')
        return change('stock', draft.target, draft.isOption, stock, false)
      }
      if (step === 'about') return preview({ ...draft, about: text.slice(0, 2000) })
      if (step === 'ready') return preview(draft)
      if (/^cz-[a-z0-9]{6}$/i.test(text)) return screens.order(text.toUpperCase())
      return screens.products(0, text.slice(0, 60))
    }
    async function askCategory(draft) {
      const categories = must(await db.from('categories').select('name').order('position').order('name'))
      return ask('category', { ...draft, choices: categories.map((c) => c.name) }, `<b>Which category is ${escape(draft.name)}?</b>`,
        rows(categories.map((c, i) => button(c.name, `cat:${i}`)), 2))
    }

    async function publish() {
      if (state.step !== 'ready') { toast = 'This product was already added or stopped'; return }
      const d = state.draft
      // The number is fixed by the message, so pressing twice cannot add it twice.
      const id = newId(d.name)
      await remember('')
      must(await db.from('products').insert({ id, name: d.name, category: d.category, price: d.price, stock: d.stock, about: d.about ?? '', image: d.photos[0], photos: d.photos.slice(1) }))
      toast = 'Added to the shop'
      await screens.product(id)
    }

    const words = {
      Orders: screens.orders, Products: () => screens.products(), Summary: screens.summary,
      'Add product': () => ask('photo', {}, 'Let’s add a product. First send a <b>photo</b> of it.'),
    }
    async function press(data) {
      const [, action, rest] = data.match(/^([a-z]+(?:[+-]\d+)?)(?::(.*))?$/) ?? []
      const step = action?.match(/^([sv])([+-]\d+)$/)
      if (step) return change('stock', rest, step[1] === 'v', Number(step[2]), true)
      switch (action) {
        case 'orders': return screens.orders()
        case 'summary': return screens.summary()
        case 'o': return screens.order(rest)
        case 'os': return setStatus(...rest.split(':'))
        case 'oc': return show(`Cancel order ${escape(rest)}? Its items go back in stock.`, [[button('Yes, cancel it', `os:${rest}:cancelled`)], [button('No, keep it', `o:${rest}`)]])
        case 'pp': return screens.products(Number(rest) || 0)
        case 'p': return screens.product(rest)
        case 'v': return screens.option(rest)
        case 'ss': case 'vs': return ask('set-stock', { target: rest, isOption: action === 'vs' }, '<b>How many do you have now?</b>')
        case 'sp': case 'vp': return ask('set-price', { target: rest, isOption: action === 'vp' }, '<b>What is the new price in birr?</b>')
        case 'hide': case 'see':
          must(await db.from('products').update({ visible: action === 'see' }).eq('id', rest))
          toast = action === 'see' ? 'Showing in the shop' : 'Hidden from the shop'
          return screens.product(rest)
        case 'add': return words['Add product']()
        case 'cat':
          if (state.step !== 'category' || !state.draft.choices[rest]) return
          return ask('price', { photos: state.draft.photos, name: state.draft.name, category: state.draft.choices[rest] }, '<b>What is the price in birr?</b>')
        case 'skip': return state.step === 'about' ? preview(state.draft) : undefined
        case 'publish': return publish()
        case 'stop':
          await remember('')
          return say('Stopped. Nothing was changed.')
      }
    }

    try {
      if (tap) await press(tap.data ?? '')
      else {
        const text = (message.text ?? '').trim()
        if (Object.hasOwn(words, text) || text.startsWith('/')) {
          if (state.step) await remember('')
          await (Object.hasOwn(words, text) ? words[text] : () => say(`<b>${shop.name} manager</b>\nUse the buttons below. You can also send a photo to add a product, or type a product name or an order number to find it.`))()
        } else await answer(text)
      }
    } catch (error) {
      console.error('Bot', error.message)
      toast = 'Something went wrong'
      await say('Something went wrong and it may not have been saved. Please check and try again.')
    } finally {
      // Stops the button from looking busy.
      if (tap) await telegram('answerCallbackQuery', { callback_query_id: tap.id, text: toast, show_alert: (toast?.length ?? 0) > 60 }).catch(() => {})
    }
  }
  return { handle }
}
