import assert from 'node:assert/strict'
import { test } from 'node:test'
import { open, place, save, stock } from './database.js'

test('an order takes stock once, and cancelling returns it once', async () => {
  const s = await open()
  await save(s)
  assert.equal((await place(s)).total, 2000)
  await place(s, { address: 'New' })
  assert.deepEqual((await s.admin('select address from orders')).map((o) => o.address), ['New'])
  assert.equal((await stock(s)).serum, 3)
  await assert.rejects(place(s, { phone: '+251700000000' }), /reference_used/)
  await assert.rejects(place(s, { items: [{ id: 'serum', quantity: 1 }], total: 1000 }), /reference_used/)
  const status = (value) => s.admin('update orders set status = $1', [value])
  for (const [value, left] of [['confirmed', 3], ['shipped', 3], ['cancelled', 5], ['cancelled', 5], ['new', 3], ['cancelled', 5]]) {
    await status(value)
    assert.equal((await stock(s)).serum, left, value)
  }
  await assert.rejects(place(s), /order_cancelled/)
  await s.db.exec('update products set stock = 1')
  await assert.rejects(status('new'), /not_enough_stock/)
})

test('orders that do not add up are refused and change nothing', async () => {
  const s = await open()
  await save(s)
  await save(s, { id: 'oil', name: 'Oil' })
  await save(s, { id: 'hidden', visible: false })
  await assert.rejects(place(s, { total: 1 }), /price_changed/)
  await assert.rejects(place(s, { items: [{ id: 'oil', quantity: 1 }, { id: 'serum', quantity: 6 }], total: 7000 }), /sold_out/)
  await assert.rejects(place(s, { items: [{ id: 'hidden', quantity: 1 }], total: 1000 }), /sold_out/)
  await assert.rejects(place(s, { items: [{ id: 'serum', quantity: -1 }], total: -1000 }))
  await assert.rejects(place(s, { items: [], total: 0 }))
  assert.deepEqual(await stock(s), { serum: 5, oil: 5, hidden: 5 })
})

test('delivery is part of the total', async () => {
  const s = await open()
  await save(s)
  const [{ id }] = await s.admin(`insert into delivery_options (name, fee) values ('Bole', 150) returning id`)
  await assert.rejects(place(s), /price_changed/)
  await assert.rejects(place(s, { delivery: id }), /price_changed/)
  assert.equal((await place(s, { delivery: id, total: 2150 })).delivery_fee, 150)
  const [far] = await s.admin(`insert into delivery_options (name, fee) values ('Adama', 150) returning id`)
  await assert.rejects(place(s, { delivery: far.id, total: 2150 }), /reference_used/)
  assert.equal((await place(s, { delivery: id, total: 2150 })).delivery_name, 'Bole')
})

test('one person cannot flood the shop with orders', async () => {
  const s = await open()
  await save(s, { stock: 100 })
  const one = (n, values) => place(s, { reference: `CZ-AAAA${String(n).padStart(2, '0')}`, items: [{ id: 'serum', quantity: 1 }], total: 1000, ...values })
  for (let n = 0; n < 5; n++) await one(n)
  await assert.rejects(one(5), /too_many/)
  await s.admin(`update orders set status = 'confirmed'`)
  await one(5)
  for (let n = 10; n < 40; n++) await one(n, { source: 'same', phone: `+2519112345${n}` })
  await assert.rejects(one(40, { source: 'same', phone: '+251911234599' }), /too_many/)
  await one(41, { source: 'elsewhere', phone: '+251911234599' })
})

test('the overview counts cash only when delivered', async () => {
  const s = await open()
  await save(s, { stock: 3 })
  await place(s)
  let r = (await s.admin('select admin_summary() as r'))[0].r
  assert.deepEqual([r.new, r.cash_30, r.low[0].stock], [1, 0, 1])
  await s.admin(`update orders set status = 'delivered'`)
  r = (await s.admin('select admin_summary() as r'))[0].r
  assert.deepEqual([r.new, r.cash_30, r.delivered_30], [0, 2000, 1])
})
