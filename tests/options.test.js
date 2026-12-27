import assert from 'node:assert/strict'
import { test } from 'node:test'
import { open, place, save, stock } from './database.js'

test('options have their own price and stock', async () => {
  const s = await open()
  await save(s, { variants: [{ name: 'Red', price: 900, stock: 2 }, { name: 'Pink', price: 1200, stock: 3 }] })
  const [red, pink] = await s.admin('select * from product_variants order by position')
  assert.deepEqual((await s.visitor('select price, stock from products'))[0], { price: 900, stock: 5 })
  await assert.rejects(place(s, { total: 1800 }), /sold_out/, 'an option must be chosen')
  await assert.rejects(place(s, { items: [{ id: 'serum', variant: red.id, quantity: 3 }], total: 2700 }), /sold_out/)
  const saved = await place(s, { items: [{ id: 'serum', variant: pink.id, quantity: 1 }, { id: 'serum', variant: red.id, quantity: 2 }], total: 3000 })
  assert.deepEqual(saved.items.map((i) => i.size).sort(), ['Pink', 'Red'])
  assert.deepEqual(await stock(s), { serum: 2, Red: 0, Pink: 2 })
  await s.admin(`update orders set status = 'cancelled'`)
  assert.deepEqual(await stock(s), { serum: 5, Red: 2, Pink: 3 })

  await s.db.query('update product_variants set stock = 1 where id = $1', [red.id])
  const edit = (r, p) => save(s, { variants: [{ id: red.id, name: 'Red', price: 900, ...r }, { id: pink.id, name: 'Pink', price: 1200, ...p }] })
  await assert.rejects(edit({ stock: 9, stock_was: 2 }, { stock: 3, stock_was: 3 }), /stock_changed/)
  await edit({ stock: 2, stock_was: 2 }, { stock: 7, stock_was: 3 })
  assert.deepEqual(await stock(s), { serum: 8, Red: 1, Pink: 7 })
  await assert.rejects(save(s, { variants: [{ name: 'A', price: 1, stock: 1 }, { name: 'a ', price: 1, stock: 1 }] }), /duplicate_option/)
  await save(s, { price: 1500, stock: 4, stock_was: 8 })
  assert.deepEqual(await stock(s), { serum: 4 })
  assert.equal((await place(s, { reference: 'CZ-BBBBBB', total: 3000 })).total, 3000)
})

test('stock stays right when a product gains or loses options', async () => {
  const s = await open()
  await save(s)
  await place(s)
  const split = (was) => save(s, { stock: null, stock_was: was, variants: [{ name: 'Red', price: 1000, stock: 1 }, { name: 'Pink', price: 1000, stock: 2 }] })
  await assert.rejects(split(5), /stock_changed/, 'an order came in while the form was open')
  await split(3)
  const cancel = async (reference) => (await s.admin(`update orders set status = 'cancelled' where reference = $1 returning items`, [reference]))[0].items
  assert.equal((await cancel('CZ-AAAAAA'))[0].returned, false)
  assert.equal((await stock(s)).serum, 3)
  await s.admin(`update orders set status = 'new'`)
  assert.equal((await stock(s)).serum, 3, 'nothing was put back, so nothing is taken')

  const red = (await s.admin(`select id from product_variants where name = 'Red'`))[0].id
  await place(s, { reference: 'CZ-BBBBBB', items: [{ id: 'serum', variant: red, quantity: 1 }], total: 1000 })
  await save(s, { stock: 4, stock_was: 2 })
  assert.equal((await cancel('CZ-BBBBBB'))[0].returned, false)
  assert.equal((await stock(s)).serum, 4)
})

test('saving a new product twice adds it once', async () => {
  const s = await open()
  await save(s)
  await save(s)
  assert.deepEqual(await stock(s), { serum: 5 })
  const options = { id: 'lip', variants: [{ name: 'Red', price: 1, stock: 2 }] }
  await save(s, options)
  await save(s, options)
  assert.deepEqual(await stock(s), { serum: 5, lip: 2, Red: 2 })
})
