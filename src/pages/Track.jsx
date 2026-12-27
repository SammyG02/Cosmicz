import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import OrderNumber from '../components/OrderNumber.jsx'
import OrderLines from '../components/OrderLines.jsx'
import Title from '../components/Title.jsx'
import { findOrder, lastOrder } from '../orders.js'
import { date, ethiopianPhone, REFERENCE } from '../shop.js'

const meaning = {
  new: 'We have your order and will call you to confirm it.',
  confirmed: 'Your order is confirmed and being prepared.',
  shipped: 'Your order is on the way. Please have the cash ready.',
  delivered: 'Your order was delivered.',
  cancelled: 'This order was cancelled.',
}

const missing = 'We can’t find that order. Check the order number and use the phone number you ordered with.'
const unavailable = 'We can’t look up orders right now. Check your connection and try again in a moment.'

export default function Track() {
  const { reference: fromAddress = '' } = useParams()
  const { state } = useLocation()
  const saved = lastOrder()
  const knownPhone = state?.phone ?? (saved?.reference === fromAddress ? saved.phone : '')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(Boolean(fromAddress && knownPhone))
  // The thank-you page turns into the normal one as soon as the order moves on.
  const placed = Boolean(state?.placed) && (!order || order.status === 'new')

  useEffect(() => {
    if (!fromAddress || !knownPhone) return
    let current = true
    findOrder(fromAddress, knownPhone)
      .then((found) => { if (current) { setOrder(found); if (!found) setError(missing) } }, () => { if (current) setError(unavailable) })
      .finally(() => { if (current) setBusy(false) })
    return () => { current = false }
  }, [fromAddress, knownPhone])

  async function submit(event) {
    event.preventDefault()
    const { reference, phone } = Object.fromEntries(new FormData(event.currentTarget))
    const number = reference.trim().toUpperCase()
    if (!REFERENCE.test(number)) return setError('An order number looks like CZ-ABC234.')
    if (!ethiopianPhone(phone)) return setError('Check your phone number. It should look like 0911 234 567.')
    setBusy(true)
    setError('')
    try {
      const found = await findOrder(number, phone)
      setOrder(found)
      if (!found) setError(missing)
    } catch {
      setError(unavailable)
    }
    setBusy(false)
  }

  if (placed || order) {
    return (
      <section className="section text">
        <Title hidden>{placed ? 'Order received' : 'Your order'}</Title>
        <div className="outcome">
          <h1 role="status">{placed ? 'Your order is placed' : 'Your order'}</h1>
          {placed && <svg className="tick" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" /><path d="M14 25l7 7 13-15" /></svg>}
        </div>
        {placed && <p>Thank you. We will call {state.phone} to confirm it.</p>}
        <OrderNumber>{placed ? fromAddress : order.reference}</OrderNumber>
        {order && (
          <>
            {!placed && <p className="muted">Ordered {date.format(new Date(order.created_at))}</p>}
            {!placed && <p role="status">{meaning[order.status]}</p>}
            <div className="summary">
              <OrderLines items={order.items} delivery={order.delivery_name ? { name: order.delivery_name, fee: order.delivery_fee } : null} total={order.total} />
              <p className="muted">Cash on delivery</p>
            </div>
          </>
        )}
        <Link className="button" to="/shop">Keep shopping</Link>
      </section>
    )
  }

  return (
    <section className="section text">
      <Title hidden>Track an order</Title>
      <h1>Track an order</h1>
      <form onSubmit={submit}>
        <label>Order number<input name="reference" defaultValue={fromAddress} placeholder="CZ-ABC234" autoCapitalize="characters" autoComplete="off" maxLength="12" required /></label>
        <label>Phone number you ordered with<input name="phone" type="tel" autoComplete="tel" defaultValue={knownPhone} placeholder="0911 234 567" required /></label>
        <p role="alert" className="error">{error}</p>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Looking' : 'Find order'}</button>
      </form>
    </section>
  )
}
