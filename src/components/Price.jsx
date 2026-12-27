import { onSale } from '../products.jsx'
import { money } from '../shop.js'

// With options at different prices this shows the lowest one, unless one is chosen.
export default function Price({ product, option }) {
  if (option) return <p className="price">{money(option.price)}</p>
  if (onSale(product)) {
    return <p className="price"><span className="unseen">Now </span>{money(product.price)} <s><span className="unseen">Was </span>{money(product.compare_price)}</s></p>
  }
  const varies = product.variants.some((v) => v.price !== product.price)
  return <p className="price">{varies && 'From '}{money(product.price)}</p>
}
