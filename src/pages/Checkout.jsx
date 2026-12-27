import { useState } from 'react'
import { Link } from 'react-router'
import { useBag } from '../bag.jsx'
import Title from '../components/Title.jsx'
import { money } from '../shop.js'

export default function Checkout() {
  const { lines, total } = useBag()
  const [tried, setTried] = useState(false)
  if (!lines.length) {
    return <section className="section empty"><Title>Checkout</Title><h1>Your bag is empty</h1><Link className="button" to="/shop">Shop all products</Link></section>
  }

  // TODO: send the order to a real payment or order service here.
  // Until then this says plainly that nothing was ordered.
  function submit(event) {
    event.preventDefault()
    setTried(true)
  }

  return (
    <section className="section">
      <Title>Checkout</Title>
      <h1>Checkout</h1>
      <div className="split">
        <form onSubmit={submit}>
          <label>Full name<input name="name" autoComplete="name" required /></label>
          <label>Phone number<input name="phone" type="tel" autoComplete="tel" required /></label>
          <label>Delivery address<textarea name="address" rows="3" autoComplete="street-address" required /></label>
          <label>Note (optional)<input name="note" /></label>
          <button className="button" type="submit">Place order</button>
          <p role="alert">{tried && 'Ordering is not switched on yet, so nothing was sent and you have not been charged.'}</p>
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
