import assert from 'node:assert/strict'
import { test } from 'node:test'
import { open, OTHER, place, save, setup, stock } from './database.js'

test('running the script again keeps everything', async () => {
  const s = await open()
  await save(s, { variants: [{ name: 'Red', price: 900, stock: 2 }] })
  await s.admin(`update categories set name = 'Face' where name = 'Skin'`)
  await s.admin(`delete from categories where name = 'Hair'`)
  await s.db.exec(setup)
  assert.deepEqual((await s.visitor('select name from categories order by position')).map((c) => c.name), ['Face', 'Body', 'Health'])
  assert.equal((await s.visitor('select category from products'))[0].category, 'Face')
})

test('visitors and other logins are kept out', async () => {
  const s = await open()
  await save(s)
  await save(s, { id: 'secret', visible: false, variants: [{ name: 'Hidden', price: 1, stock: 1 }] })
  await place(s)
  for (const who of [s.visitor, s.other]) {
    assert.equal((await who('select * from products')).length, 1)
    assert.equal((await who('select * from product_variants')).length, 0)
    for (const query of [
      `insert into products (id, name, category, price, image) values ('x', 'x', 'Skin', 1, 'x')`,
      `insert into product_variants (product_id, name, price) values ('serum', 'x', 1)`,
      `insert into categories (name) values ('x')`,
      `insert into delivery_options (name, fee) values ('x', 0)`,
      `insert into admins values ('${OTHER}')`,
      `insert into storage.objects (bucket_id, name) values ('products', 'x')`,
      `select save_product('{"id": "serum"}')`,
      `select place_order('{}')`,
      `select track_order('CZ-AAAAAA', '+251911234567')`,
      `select order_alerted('CZ-AAAAAA')`,
      `select * from admins`,
    ]) await assert.rejects(who(query), undefined, query)
  }
  assert.equal((await s.other(`update settings set phone = 'x' returning id`)).length, 0)
  assert.equal((await s.other('delete from categories returning name')).length, 0)
  assert.equal((await s.other('select * from orders')).length, 0)
  assert.equal((await s.other('select admin_summary() as r'))[0].r, null)
  await assert.rejects(s.visitor('select * from orders'))
  await assert.rejects(s.admin('update orders set total = 1'))
  await assert.rejects(s.admin(`select place_order('{}')`))
})

test('saving a product keeps stock that an order changed meanwhile', async () => {
  const s = await open()
  await save(s)
  await place(s)
  await save(s, { name: 'Better serum', stock: 5, stock_was: 5 })
  assert.equal((await stock(s)).serum, 3)
  await assert.rejects(save(s, { stock: 9, stock_was: 5 }), /stock_changed/)
  await save(s, { stock: 9, stock_was: 3 })
  assert.equal((await stock(s)).serum, 9)
})
