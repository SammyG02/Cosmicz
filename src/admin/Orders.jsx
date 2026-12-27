import { useCallback, useEffect, useRef, useState } from 'react'
import OrderLines from '../components/OrderLines.jsx'
import { date, ethiopianPhone, payments, statuses } from '../shop.js'

const views = { 'To do': ['new', 'confirmed', 'shipped'], Delivered: ['delivered'], Cancelled: ['cancelled'] }
const PAGE = 50

// Finds an order by its number, or every order of a customer by phone number or name.
function matching(query, text) {
  const phone = ethiopianPhone(text)
  if (phone) return query.eq('phone', phone)
  if (/^cz-/i.test(text)) return query.ilike('reference', `${text.replace(/[%_\\]/g, '')}%`)
  return query.ilike('name', `%${text.replace(/[%_\\]/g, '')}%`)
}

export default function Orders({ supabase }) {
  const [view, setView] = useState('To do')
  const [size, setSize] = useState(PAGE)
  const [search, setSearch] = useState('')
  const [orders, setOrders] = useState(null)
  const [more, setMore] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(null)
  const latest = useRef(0)

  const load = useCallback(async () => {
    const request = ++latest.current
    const all = supabase.from('orders').select('*')
    const { data, error } = await (search ? matching(all, search) : all.in('status', views[view]))
      .order('created_at', { ascending: false }).limit(size + 1)
    if (request !== latest.current) return
    setFailed(Boolean(error))
    if (error) return
    setOrders(data.slice(0, size))
    setMore(data.length > size)
  }, [supabase, view, size, search])

  // Refresh when the owner comes back to this tab, so new orders are not missed.
  useEffect(() => {
    load()
    const onShow = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [load])

  async function setStatus(order, status) {
    setBusy(order.id)
    setMessage('')
    // Matching the old status stops two people changing the same order without noticing.
    const { data, error } = await supabase.from('orders').update({ status })
      .eq('id', order.id).eq('status', order.status).select('items')
    if (error?.message === 'not_enough_stock') setMessage(`${order.reference} can’t be reopened, because there is not enough stock left.`)
    else if (error) setMessage(`${order.reference} was not changed. Check your connection and try again.`)
    else if (!data.length) setMessage(`${order.reference} was already changed somewhere else. The list is up to date now.`)
    else setMessage(`${order.reference} is now ${statuses[status].toLowerCase()}.${status === 'cancelled' ? data[0].items.some((i) => i.returned === false)
        ? ` Not put back in stock, because the product’s options changed or it is gone: ${data[0].items.filter((i) => i.returned === false).map((i) => `${i.quantity} × ${i.name}`).join(', ')}. Please correct the stock yourself.`
        : ' Its items are back in stock.' : ''}`)
    await load()
    setBusy(null)
  }

  return (
    <section className="section">
      <h1>Orders</h1>
      <div className="filters">
        <div className="tabs" role="group" aria-label="Show">
          {Object.keys(views).map((v) => (
            <button key={v} type="button" aria-pressed={!search && view === v} onClick={() => { if (v !== view || search) { setSearch(''); setView(v); setSize(PAGE); setOrders(null); setMessage('') } }}>{v}</button>
          ))}
        </div>
        <form className="search" role="search" key={search} onSubmit={(e) => { e.preventDefault(); const text = e.currentTarget.elements.find.value.trim(); if (text !== search) { setSearch(text); setSize(PAGE); setOrders(null); setMessage('') } }}>
          <input name="find" type="search" defaultValue={search} aria-label="Find by order number, phone or name" placeholder="Number, phone or name" />
          <button className="plain" type="submit">Find</button>
        </form>
        <button className="plain" type="button" onClick={() => { setMessage(''); load() }}>Refresh</button>
      </div>
      <p className="notice" role="status">{message}</p>
      {failed && <p className="error" role="alert">Could not load the orders. Check your connection and refresh.</p>}
      {search && orders && <p className="muted">All orders matching “{search}”</p>}
      {!orders && !failed && <p className="muted">Loading</p>}
      {orders?.length === 0 && <p className="muted">No orders here.</p>}
      <ul className="orders">
        {orders?.map((o) => (
          <li key={o.id}>
            <div>
              <h2>{o.reference}</h2>
              <p className="muted">{date.format(new Date(o.created_at))}</p>
              <label>Status
                <select value={o.status} disabled={busy !== null} onChange={(e) => setStatus(o, e.target.value)}>
                  {Object.entries(statuses).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            </div>
            <div>
              <p><strong>{o.name}</strong></p>
              <p><a className="text-link" href={`tel:${o.phone}`}>{o.phone}</a></p>
              <p>{o.city}, {o.address}</p>
              {o.note && <p>Note: {o.note}</p>}
            </div>
            <div>
              <OrderLines items={o.items} delivery={o.delivery_name ? { name: o.delivery_name, fee: o.delivery_fee } : null} total={o.total} note={false} />
              <p className="muted">{payments.find((p) => p.id === o.payment)?.name ?? o.payment}{o.status === 'delivered' ? ', paid' : ', not paid yet'}</p>
            </div>
          </li>
        ))}
      </ul>
      {more && <button className="button" type="button" onClick={() => setSize(size + PAGE)}>Show more</button>}
    </section>
  )
}
