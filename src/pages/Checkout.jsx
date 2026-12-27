import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useBag } from '../bag.jsx'
import OrderLines from '../components/OrderLines.jsx'
import Title from '../components/Title.jsx'
import { findOrder, newReference, rememberOrder, setUnanswered, unanswered } from '../orders.js'
import { useProducts } from '../products.jsx'
import { ethiopianPhone, money, payments } from '../shop.js'

const problems = {
  sold_out: 'Your order was not placed, because something in your bag just sold out. Check your bag and try again.',
  price_changed: 'Your order was not placed, because a price or delivery option has changed. Check the new total and try again.',
  order_cancelled: 'Your earlier try was received and then cancelled. Press the button again to place a new order.',
  too_many: 'Your order was not placed, because there are already several new orders waiting. We will call you about those first.',
  invalid: 'Your order was not placed. Please check your details and try again.',
  'not-configured': 'We can’t take orders right now, so your order was not placed.',
}

export default function Checkout() {
  const { lines: all, total: subtotal, clear } = useBag()
  const { delivery: options, settings, reload } = useProducts()
  const navigate = useNavigate()
  const lines = all.filter((l) => l.quantity > 0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [chosen, setChosen] = useState('')
  const delivery = options.find((d) => d.id === chosen) ?? (options.length === 1 ? options[0] : null)
  const total = subtotal + (delivery?.fee ?? 0)
  // If the answer to an earlier try got lost, find out what happened to it before anything
  // else. Otherwise a refresh or a changed bag could lead to a second order.
  const [check, setCheck] = useState(() => (unanswered() ? 'busy' : 'done'))
  const reference = useRef(null)

  function finish(number, phone) {
    setUnanswered(null)
    rememberOrder(number, phone)
    navigate(`/order/${number}`, { state: { placed: true, phone }, replace: true })
    clear()
    reload()
  }

  // Answers true if the earlier order exists, in which case the customer is taken to it.
  async function settleEarlier() {
    const earlier = unanswered()
    if (!earlier) return false
    const order = await findOrder(earlier.reference, earlier.phone)
    if (order && order.status !== 'cancelled') {
      finish(earlier.reference, earlier.phone)
      return true
    }
    setUnanswered(null)
    // Not saved so far. Keep its number for the same bag, in case it still arrives.
    if (!order) reference.current = { bag: earlier.bag, number: earlier.reference }
    return false
  }

  async function runCheck() {
    setCheck('busy')
    try {
      if (!await settleEarlier()) setCheck('done')
    } catch {
      setCheck('failed')
    }
  }
  const started = useRef(false)
  useEffect(() => {
    if (check !== 'busy' || started.current) return
    started.current = true
    runCheck()
  })

  if (check !== 'done') {
    return (
      <section className="section empty">
        <Title hidden>Checkout</Title>
        <h1>{check === 'busy' ? 'Checking your last order' : 'We can’t check your last order'}</h1>
        <p role="status">{check === 'busy' ? 'One moment.' : 'We need to know whether it arrived, so that you don’t order twice. Check your connection and try again.'}</p>
        {check === 'failed' && <button className="button" type="button" onClick={runCheck}>Try again</button>}
      </section>
    )
  }

  if (!lines.length) {
    return <section className="section empty"><Title hidden>Checkout</Title><h1>{all.length ? 'Sold out' : 'Your bag is empty'}</h1>{error && <p role="alert">{error}</p>}<Link className="button" to="/shop">Shop all products</Link></section>
  }

  async function submit(event) {
    event.preventDefault()
    if (sending) return
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    for (const [name, label] of [['name', 'your full name'], ['city', 'your city'], ['address', 'your area and nearest landmark']]) {
      if (!fields[name].trim()) {
        setError(`Enter ${label}.`)
        form.elements[name].focus()
        return
      }
    }
    const phone = ethiopianPhone(fields.phone)
    if (!phone) {
      setError('Enter an Ethiopian mobile number, such as 0911 234 567.')
      form.elements.phone.focus()
      return
    }
    const items = lines.map((l) => ({ id: l.product.id, variant: l.option?.id ?? '', quantity: l.quantity }))
    const bag = JSON.stringify(items)
    setError('')
    setSending(true)
    try {
      const earlier = unanswered()
      if (earlier && earlier.bag !== bag && await settleEarlier()) return
      if (reference.current?.bag !== bag) reference.current = { bag, number: earlier?.bag === bag ? earlier.reference : newReference() }
      const { number } = reference.current
      setUnanswered({ reference: number, phone, bag })
      const response = await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, phone, reference: number, total, delivery: delivery?.id ?? '', items }),
      })
      const result = await response.json().catch(() => null)
      if (response.ok && result?.reference === number) return finish(number, phone)
      if (problems[result?.error]) {
        // A clear answer: this try was not saved.
        setUnanswered(null)
        if (result.error === 'order_cancelled') reference.current = null
        if (result.error === 'sold_out' || result.error === 'price_changed') await reload()
        setError(problems[result.error])
      } else if (result?.error === 'reference_used') {
        setError(`We already have order ${number} from your first try, with the details you entered then. We will call you about it, and you can change them on the phone.`)
      } else {
        setError('We could not confirm your order. Please try again in a moment. You won’t be sent the same order twice.')
      }
    } catch {
      setError('We could not confirm your order. Check your connection and try again. You won’t be sent the same order twice.')
    }
    setSending(false)
  }

  return (
    <section className="section">
      <Title hidden>Checkout</Title>
      <h1>Checkout</h1>
      <div className="split">
        <form onSubmit={submit}>
          <label>Full name<input name="name" autoComplete="name" maxLength="80" required /></label>
          <label>Mobile number<input name="phone" type="tel" autoComplete="tel" placeholder="0911 234 567" required /></label>
          <label>City<input name="city" autoComplete="address-level2" maxLength="60" required /></label>
          <label>Area and nearest landmark<textarea name="address" rows="3" maxLength="300" required /></label>
          <label>Note (optional)<input name="note" maxLength="300" /></label>
          <input className="website" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          {options.length > 0 && (
            <fieldset>
              <legend>Delivery</legend>
              {options.map((d) => (
                <label className="option" key={d.id}>
                  <input type="radio" name="way" value={d.id} checked={delivery?.id === d.id} onChange={() => setChosen(d.id)} required />
                  <span>{d.name}</span><span>{d.fee ? money(d.fee) : 'Free'}</span>
                </label>
              ))}
            </fieldset>
          )}
          <fieldset>
            <legend>Payment</legend>
            {payments.map((p) => (
              <label className="option" key={p.id}>
                <input type="radio" name="payment" value={p.id} disabled={!p.active} defaultChecked={p.active} required />
                <span>{p.name}</span>
                {!p.active && <span>Coming soon</span>}
              </label>
            ))}
          </fieldset>
          <p role="alert" className="error">{error}</p>
          <button className="button" type="submit" disabled={sending}>{sending ? 'Sending order' : options.length && !delivery ? 'Place order' : `Place order, ${money(total)}`}</button>
          {settings.privacy && <p className="muted">We use your details to deliver your order. <Link className="text-link" to="/privacy">Privacy</Link></p>}
        </form>
        <aside className="summary">
          <h2>Your order</h2>
          {options.length > 0 && !delivery
            ? <OrderLines items={lines.map(asItem)} delivery={{ name: 'choose an option', fee: null }} total={subtotal} />
            : <OrderLines items={lines.map(asItem)} delivery={delivery} total={total} />}
          <Link className="text-link" to="/bag">Change bag</Link>
        </aside>
      </div>
    </section>
  )
}

const asItem = (l) => ({ id: l.product.id, variant: l.option?.id, name: l.product.name, size: l.detail, price: l.price, quantity: l.quantity })
