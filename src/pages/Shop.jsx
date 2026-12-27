import { useSearchParams } from 'react-router'
import ProductCard from '../components/ProductCard.jsx'
import Title from '../components/Title.jsx'
import { useProducts } from '../products.jsx'
import { categories } from '../shop.js'

const sorts = {
  new: () => 0,
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
}

export default function Shop() {
  const { products } = useProducts()
  // Filters live in the address, so a filtered page can be shared.
  const [params, setParams] = useSearchParams()
  const category = categories.includes(params.get('category')) ? params.get('category') : ''
  const query = params.get('q') ?? ''
  const sort = Object.hasOwn(sorts, params.get('sort')) ? params.get('sort') : 'new'

  const set = (key, value) =>
    setParams((now) => {
      const next = new URLSearchParams(now)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })

  const words = query.trim().toLowerCase()
  const shown = products
    .filter((p) => (!category || p.category === category) && `${p.name} ${p.category} ${p.about}`.toLowerCase().includes(words))
    .sort(sorts[sort])

  return (
    <section className="section">
      <Title>{category || 'All products'}</Title>
      <h1>{category || 'All products'}</h1>
      <div className="filters">
        <div className="tabs" role="group" aria-label="Category">
          {['', ...categories].map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => set('category', c)}>{c || 'All'}</button>
          ))}
        </div>
        <input type="search" aria-label="Search products" placeholder="Search" value={query} onChange={(e) => set('q', e.target.value)} />
        <select aria-label="Sort by" value={sort} onChange={(e) => set('sort', e.target.value === 'new' ? '' : e.target.value)}>
          <option value="new">Newest</option>
          <option value="low">Price, low to high</option>
          <option value="high">Price, high to low</option>
        </select>
      </div>
      <p className="muted" role="status">{shown.length} {shown.length === 1 ? 'product' : 'products'}</p>
      {shown.length > 0
        ? <div className="grid">{shown.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        : <div className="empty"><p>{products.length ? 'Nothing matches that search.' : 'New products are on their way.'}</p>{products.length > 0 && <button className="button" type="button" onClick={() => setParams({}, { replace: true })}>Show all products</button>}</div>}
    </section>
  )
}
