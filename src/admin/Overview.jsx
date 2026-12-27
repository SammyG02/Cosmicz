import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { money } from '../shop.js'

export default function Overview({ supabase }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    const load = () => {
      if (document.hidden) return
      supabase.rpc('admin_summary').then(({ data, error }) => {
        if (!current) return
        setFailed(Boolean(error))
        if (data) setData(data)
      })
    }
    load()
    document.addEventListener('visibilitychange', load)
    return () => { current = false; document.removeEventListener('visibilitychange', load) }
  }, [supabase])

  return (
    <section className="section">
      <h1>Overview</h1>
      {failed && <p className="error" role="alert">Could not load the figures. Check your connection and reload the page.</p>}
      {!data && !failed && <p className="muted">Loading</p>}
      {data && (
        <>
          <dl className="figures">
            <div><dt>New, to call</dt><dd>{data.new}</dd></div>
            <div><dt>Confirmed, to send</dt><dd>{data.confirmed}</dd></div>
            <div><dt>On the way</dt><dd>{data.shipped}</dd></div>
          </dl>
          <p><Link className="text-link" to="/admin/orders">See orders</Link></p>
          <h2>Last 30 days</h2>
          <dl className="figures">
            <div><dt>Orders, without cancelled</dt><dd>{data.orders_30}</dd></div>
            <div><dt>Delivered</dt><dd>{data.delivered_30}</dd></div>
            <div><dt>Cash from delivered orders</dt><dd>{money(data.cash_30)}</dd></div>
          </dl>
          <h2>Running low</h2>
          {data.low.length === 0 && <p className="muted">{data.products ? 'Everything in the shop has more than 3 in stock.' : 'There are no products in the shop yet.'}</p>}
          <ul className="plain-list">
            {data.low.map((l) => (
              <li className="row" key={`${l.id}|${l.option}`}><Link to={`/admin/products/${l.id}`}>{l.name}{l.option && `, ${l.option}`}</Link><span>{l.stock ? `${l.stock} left` : <strong>Sold out</strong>}</span></li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
