import { Link } from 'react-router'
import { useBag } from '../bag.jsx'
import Quantity from '../components/Quantity.jsx'
import Title from '../components/Title.jsx'
import { photoSizes, useProducts } from '../products.jsx'
import { money } from '../shop.js'

export default function Bag() {
  const { lines, count, total, setQuantity } = useBag()
  const { delivery } = useProducts()
  if (!lines.length) {
    return <section className="section empty"><Title hidden>Bag</Title><h1>Your bag is empty</h1><Link className="button" to="/shop">Shop all products</Link></section>
  }
  return (
    <section className="section">
      <Title hidden>Bag</Title>
      <h1>Your bag</h1>
      <div className="split">
        <ul className="lines">
          {lines.map(({ key, product: p, detail, price, max, quantity, reduced }) => {
            const name = detail ? `${p.name}, ${detail}` : p.name
            return (
              <li key={key}>
                <Link className="photo" to={`/product/${p.id}`}><img src={p.image} {...photoSizes(p.image, '112px')} alt="" width="800" height="1000" /></Link>
                <div>
                  <div className="row"><Link to={`/product/${p.id}`}>{p.name}</Link><span>{money(price * quantity)}</span></div>
                  <p className="muted">{[detail, quantity > 1 && `${money(price)} each`].filter(Boolean).join(', ')}</p>
                  {reduced && <p className="error">{quantity ? `Only ${quantity} left, so we changed the quantity.` : 'Sold out'}</p>}
                  <div className="row">{quantity > 0 && <Quantity value={quantity} max={max} name={name} onChange={(n) => setQuantity(key, n)} />}
                    <button className="plain" type="button" aria-label={`Remove ${name}`} onClick={() => { setQuantity(key, 0); document.getElementById('main').focus({ preventScroll: true }) }}>Remove</button></div>
                </div>
              </li>
            )
          })}
        </ul>
        <aside className="summary">
          <div className="row total"><span>Subtotal</span><span>{money(total)}</span></div>
          <p className="muted">{delivery.length ? 'You choose delivery at checkout.' : 'Delivery is not included. We tell you the cost when we call.'}</p>
          {count > 0 && <Link className="button" to="/checkout">Go to checkout</Link>}
          <Link className="text-link" to="/shop">Keep shopping</Link>
        </aside>
      </div>
    </section>
  )
}
