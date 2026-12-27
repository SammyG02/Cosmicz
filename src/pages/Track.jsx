import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import OrderLines from '../components/OrderLines.jsx'
import Title from '../components/Title.jsx'
import { date, ethiopianPhone, REFERENCE } from '../shop.js'

const KEY = 'cosmicz-last-order'

// Lets the customer refresh the confirmation page. Forgotten when the tab closes.
export function remember(reference, phone) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ reference, phone })) } catch { /* private browsing */ }
}
function recall() {
  try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {} } catch { return {} }
}

const meaning = {
  new: 'We have your order and will call you to confirm it.',
  confirmed: 'Your order is confirmed and being prepared.',
  shipped: 'Your order is on the way. Please have the cash ready.',
  delivered: 'Your order was delivered.',
  cancelled: 'This order was cancelled.',
}

async function look(reference, phone) {
  const response = await fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference, phone }) })
  if (response.ok) return response.json()
  throw new Error(response.status === 404 ? 'We can’t find that order. Check the order number and use the phone number you ordered with.' : 'We can’t look up orders right now. Please try again in a moment.')
}

export default function Track() {
  const { reference: fromAddress = '' } = useParams()
  const { state } = useLocation()
  const saved = recall()
  const knownPhone = state?.phone ?? (saved.reference === fromAddress ? saved.phone : '')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(Boolean(fromAddress && knownPhone))

  useEffect(() => {
    if (!fromAddress || !knownPhone) return
    let current = true
    look(fromAddress, knownPhone)
      .then((found) => { if (current) setOrder(found) }, (e) => { if (current && !state?.placed) setError(e.message) })
      .finally(() => { if (current) setBusy(false) })
    return () => { current = false }
  }, [fromAddress, knownPhone, state?.placed])

  async function submit(event) {
    event.preventDefault()
    const { reference, phone } = Object.fromEntries(new FormData(event.currentTarget))
    const number = reference.trim().toUpperCase()
    if (!REFERENCE.test(number)) return setError('An order number looks like CZ-ABC234.')
    if (!ethiopianPhone(phone)) return setError('Enter an Ethiopian mobile number, such as 0911 234 567.')
    setBusy(true)
    setError('')
    try {
      setOrder(await look(number, phone))
    } catch (e) {
      setError(e instanceof TypeError ? 'Check your connection and try again.' : e.message)
    }
    setBusy(false)
  }

  if (state?.placed || order) {
    return (
      <section className="section text">
        <Title hidden>{state?.placed ? 'Order received' : 'Your order'}</Title>
        <h1>{state?.placed ? 'Thank you, we have your order' : `Order ${order.reference}`}</h1>
        {state?.placed && <p>Your order number is <strong>{fromAddress}</strong>. Keep it to check your order later. We will call {state.phone} to confirm it.</p>}
        {order && (
          <>
            {!state?.placed && <p className="muted">Ordered {date.format(new Date(order.created_at))}</p>}
            {!state?.placed && <p role="status">{meaning[order.status]}</p>}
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
        <label>Mobile number you ordered with<input name="phone" type="tel" autoComplete="tel" defaultValue={knownPhone} placeholder="0911 234 567" required /></label>
        <p role="alert" className="error">{error}</p>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Looking' : 'Find order'}</button>
      </form>
    </section>
  )
}
