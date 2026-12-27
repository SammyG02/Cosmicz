import { Link } from 'react-router'
import { useBag } from '../bag.jsx'
import { onSale, photoSizes } from '../products.jsx'
import Price from './Price.jsx'

export default function ProductCard({ product: p, eager = false }) {
  const { add } = useBag()
  return (
    <article className="card">
      <Link to={`/product/${p.id}`}>
        <div className="photo">
          <img src={p.image} {...photoSizes(p.image, '(max-width: 860px) 50vw, 25vw')} alt="" width="800" height="1000" loading={eager ? 'eager' : 'lazy'} />
          {!p.stock ? <span className="tag">Sold out</span> : onSale(p) && <span className="tag">Sale</span>}
        </div>
        <h3>{p.name}</h3>
        <Price product={p} />
      </Link>
      {p.stock > 0 && (p.variants.length
        ? <Link className="add" to={`/product/${p.id}`} aria-label={`Choose option for ${p.name}`}>Choose option</Link>
        : <button className="add" type="button" aria-label={`Add to bag: ${p.name}`} onClick={() => add(p)}>Add to bag</button>)}
    </article>
  )
}
