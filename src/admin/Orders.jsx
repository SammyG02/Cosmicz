import { useCallback, useEffect, useRef, useState } from 'react'
import { money, payments, shop } from '../shop.js'

const statuses = { new: 'New', confirmed: 'Confirmed', delivered: 'Delivered', cancelled: 'Cancelled' }
const views = { 'To do': ['new', 'confirmed'], Delivered: ['delivered'], Cancelled: ['cancelled'] }
const PAGE = 50
const when = new Intl.DateTimeFormat(shop.locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Addis_Ababa' })

export default function Orders({ supabase }) {
  const [view, setView] = useState('To do')
  const [size, setSize] = useState(PAGE)
  const [orders, setOrders] = useState(null)
  const [more, setMore] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(null)
  const latest = useRef(0)

  const load = useCallback(async () => {
    const request = ++latest.current
    const { data, error } = await supabase.from('orders').select('*')
      .in('status', views[view]).order('created_at', { ascending: false }).limit(size + 1)
    if (request !== latest.current) return
    if (error) return setMessage('Could not load the orders. Check your connection and refresh.')
    setOrders(data.slice(0, size))
    setMore(data.length > size)
  }, [supabase, view, size])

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
      .eq('id', order.id).eq('status', order.status).select('id')
    if (error?.message === 'not_enough_stock') setMessage(`${order.reference} can’t be reopened, because there is not enough stock left.`)
    else if (error) setMessage(`${order.reference} was not changed. Check your connection and try again.`)
    else if (!data.length) setMessage(`${order.reference} was already changed somewhere else. The list is up to date now.`)
    else setMessage(`${order.reference} is now ${statuses[status].toLowerCase()}.${status === 'cancelled' ? ' Its items are back in stock.' : ''}`)
    await load()
    setBusy(null)
  }

  return (
    <section className="section">
      <h1>Orders</h1>
      <div className="filters">
        <div className="tabs" role="group" aria-label="Show">
          {Object.keys(views).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => { if (v !== view) { setView(v); setSize(PAGE); setOrders(null); setMessage('') } }}>{v}</button>
          ))}
        </div>
        <button className="plain" type="button" onClick={() => { setMessage(''); load() }}>Refresh</button>
      </div>
      <p className="notice" role="status">{message}</p>
      {!orders && !message && <p className="muted">Loading</p>}
      {orders?.length === 0 && <p className="muted">No orders here.</p>}
      <ul className="orders">
        {orders?.map((o) => (
          <li key={o.id}>
            <div>
              <h2>{o.reference}</h2>
              <p className="muted">{when.format(new Date(o.created_at))}</p>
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
              {o.items.map((i) => <div className="row" key={i.id}><span>{i.quantity} × {i.name}{i.size && `, ${i.size}`}</span><span>{money(i.price * i.quantity)}</span></div>)}
              <div className="row"><strong>Subtotal</strong><strong>{money(o.total)}</strong></div>
              <p className="muted">{payments.find((p) => p.id === o.payment)?.name ?? o.payment}</p>
            </div>
          </li>
        ))}
      </ul>
      {more && <button className="button" type="button" onClick={() => setSize(size + PAGE)}>Show more</button>}
    </section>
  )
}
