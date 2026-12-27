import { Link } from 'react-router'
import { useBag } from '../bag.jsx'
import Quantity from '../components/Quantity.jsx'
import Title from '../components/Title.jsx'
import { limit } from '../products.jsx'
import { money } from '../shop.js'

export default function Bag() {
  const { lines, count, total, setQuantity } = useBag()
  if (!lines.length) {
    return <section className="section empty"><Title>Bag</Title><h1>Your bag is empty</h1><Link className="button" to="/shop">Shop all products</Link></section>
  }
  return (
    <section className="section">
      <Title>Bag</Title>
      <h1>Your bag</h1>
      <div className="split">
        <ul className="lines">
          {lines.map(({ product: p, quantity, reduced }) => (
            <li key={p.id}>
              <Link className="photo" to={`/product/${p.id}`}><img src={p.image} alt={p.name} width="800" height="1000" /></Link>
              <div>
                <div className="row"><Link to={`/product/${p.id}`}>{p.name}</Link><span>{money(p.price * quantity)}</span></div>
                <p className="muted">{p.size}</p>
                {reduced && <p className="error">{quantity ? `Only ${quantity} left, so we changed the quantity.` : 'Sold out'}</p>}
                <div className="row">{quantity > 0 && <Quantity value={quantity} max={limit(p)} name={p.name} onChange={(n) => setQuantity(p.id, n)} />}
                  <button className="plain" type="button" aria-label={`Remove ${p.name}`} onClick={() => setQuantity(p.id, 0)}>Remove</button></div>
              </div>
            </li>
          ))}
        </ul>
        <aside className="summary">
          <div className="row total"><span>Subtotal</span><span>{money(total)}</span></div>
          <p className="muted">Delivery is not included.</p>
          {count > 0 && <Link className="button" to="/checkout">Go to checkout</Link>}
        </aside>
      </div>
    </section>
  )
}
