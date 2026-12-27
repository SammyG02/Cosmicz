import { useState } from 'react'
import { Link } from 'react-router'
import { useBag } from '../bag.jsx'
import Title from '../components/Title.jsx'
import { useProducts } from '../products.jsx'
import { ethiopianPhone, money, payments } from '../shop.js'

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newReference = () =>
  'CZ-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => LETTERS[n % LETTERS.length]).join('')

export default function Checkout() {
  const { lines: all, total, clear } = useBag()
  const { reload } = useProducts()
  const lines = all.filter((l) => l.quantity > 0)
  // Kept across retries, so the owner can spot an order that was sent twice.
  const [reference] = useState(newReference)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [placed, setPlaced] = useState(null)

  if (placed) {
    return (
      <section className="section empty">
        <Title>Order received</Title>
        <h1>Thank you, we have your order</h1>
        <p role="status">Your order number is <strong>{placed.reference}</strong>. We will call {placed.phone} to confirm delivery. Have {money(placed.total)} plus the delivery cost ready in cash.</p>
        <Link className="button" to="/shop">Keep shopping</Link>
      </section>
    )
  }
  if (!lines.length) {
    return <section className="section empty"><Title>Checkout</Title><h1>{all.length ? 'Sold out' : 'Your bag is empty'}</h1>{error && <p role="alert">{error}</p>}<Link className="button" to="/shop">Shop all products</Link></section>
  }

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    const phone = ethiopianPhone(fields.phone)
    if (!phone) {
      setError('Enter an Ethiopian mobile number, such as 0911 234 567.')
      form.elements.phone.focus()
      return
    }
    setError('')
    setSending(true)
    try {
      const response = await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, phone, reference, total, items: lines.map((l) => ({ id: l.product.id, quantity: l.quantity })) }),
      })
      const result = await response.json().catch(() => null)
      if (response.ok && result?.reference === reference) {
        setPlaced({ reference, phone, total: result.total })
        clear()
        reload()
      } else if (result?.error === 'sold_out' || result?.error === 'price_changed') {
        await reload()
        setError(result.error === 'sold_out'
          ? 'Your order was not placed, because something in your bag just sold out. Check your bag and try again.'
          : 'Your order was not placed, because a price has changed. Check the new total and try again.')
      } else if (result?.error === 'reference_used') {
        setError(`We already have order ${reference} from your first try, with a different phone number. Please don’t order again unless nobody calls you.`)
      } else if (response.status === 400) {
        setError('Your order was not placed. Please check your details and try again.')
      } else if (response.status === 502) {
        setError('We could not confirm your order. Please try again in a moment.')
      } else {
        setError('We can’t take orders right now, so your order was not placed.')
      }
    } catch {
      setError('We could not confirm your order. Check your connection and try again.')
    }
    setSending(false)
  }

  return (
    <section className="section">
      <Title>Checkout</Title>
      <h1>Checkout</h1>
      <div className="split">
        <form onSubmit={submit}>
          <label>Full name<input name="name" autoComplete="name" maxLength="80" required /></label>
          <label>Mobile number<input name="phone" type="tel" autoComplete="tel" placeholder="0911 234 567" required /></label>
          <label>City<input name="city" autoComplete="address-level2" maxLength="60" required /></label>
          <label>Area and nearest landmark<textarea name="address" rows="3" maxLength="300" required /></label>
          <label>Note (optional)<input name="note" maxLength="300" /></label>
          <input className="website" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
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
          <button className="button" type="submit" disabled={sending}>{sending ? 'Sending order' : 'Place order'}</button>
          <p role="alert" className="error">{error}</p>
        </form>
        <aside className="summary">
          {lines.map(({ product: p, quantity }) => <div className="row" key={p.id}><span>{quantity} × {p.name}</span><span>{money(p.price * quantity)}</span></div>)}
          <div className="row total"><span>Subtotal</span><span>{money(total)}</span></div>
          <p className="muted">Delivery is not included.</p>
        </aside>
      </div>
    </section>
  )
}
