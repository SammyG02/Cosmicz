import { Link } from 'react-router'
import { money } from '../shop.js'

export default function ProductCard({ product }) {
  return (
    <Link className="card" to={`/product/${product.id}`}>
      <div className="photo"><img src={`/images/${product.image}`} alt="" width="800" height="1000" /></div>
      <div className="row"><span>{product.name}</span><span>{money(product.price)}</span></div>
    </Link>
  )
}
