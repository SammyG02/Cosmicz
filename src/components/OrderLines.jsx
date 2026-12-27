import { money } from '../shop.js'

// `delivery` is null while the shop has no delivery prices.
export default function OrderLines({ items, delivery, total, note }) {
  return (
    <>
      {items.map((i) => (
        <div className="row" key={`${i.id}|${i.variant ?? ''}`}>
          <span>{i.quantity} × {i.name}{i.size && `, ${i.size}`}</span><span>{money(i.price * i.quantity)}</span>
        </div>
      ))}
      {delivery && <div className="row"><span>Delivery, {delivery.name}</span><span>{delivery.fee === null ? '' : delivery.fee ? money(delivery.fee) : 'Free'}</span></div>}
      <div className="row total"><span>{delivery && delivery.fee !== null ? 'Total' : 'Subtotal'}</span><span>{money(total)}</span></div>
      {!delivery && note !== false && <p className="muted">Delivery is not included. We tell you the cost when we call.</p>}
    </>
  )
}
