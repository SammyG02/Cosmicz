import { useEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import ProductCard from '../components/ProductCard.jsx'
import Title from '../components/Title.jsx'
import { useProducts } from '../products.jsx'
import { unit } from '../shop.js'

const PAGE = 24
const sorts = {
  new: () => 0,
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
}

const amount = (text) => (text && Number(text) >= 0 ? Number(text) * unit : null)

export default function Shop() {
  const { products, categories } = useProducts()
  const location = useLocation()
  // Filters live in the address, so a filtered page can be shared.
  const [params, setParams] = useSearchParams()
  const category = categories.includes(params.get('category')) ? params.get('category') : ''
  const query = params.get('q') ?? ''
  const sort = Object.hasOwn(sorts, params.get('sort')) ? params.get('sort') : 'new'
  const inStock = params.get('stock') === '1'
  const min = amount(params.get('min'))
  const max = amount(params.get('max'))

  // Kept in the address too, so going back from a product returns to the same place.
  const count = Math.max(PAGE, Math.min(Number.parseInt(params.get('show')) || 0, 2000))

  const search = useRef(null)
  useEffect(() => { if (location.state?.search) search.current.focus() }, [location.state, location.key])

  const set = (key, value) =>
    setParams((now) => {
      const next = new URLSearchParams(now)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'show') next.delete('show')
      return next
    }, { replace: true })

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const found = products
    .filter((p) => {
      const text = `${p.name} ${p.category} ${p.about} ${p.variants.map((v) => v.name).join(' ')}`.toLowerCase()
      return (!category || p.category === category) && (!inStock || p.stock > 0)
        && (min === null || p.price >= min) && (max === null || p.price <= max)
        && words.every((w) => text.includes(w))
    })
    .sort(sorts[sort])

  return (
    <section className="section">
      <Title canonical={category ? `/shop?category=${encodeURIComponent(category)}` : '/shop'}>{category || 'All products'}</Title>
      <h1>{category || 'All products'}</h1>
      <div className="filters">
        <div className="tabs" role="group" aria-label="Category">
          {['', ...categories].map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => set('category', c)}>{c || 'All'}</button>
          ))}
        </div>
        <input ref={search} type="search" aria-label="Search products" placeholder="Search" value={query} onChange={(e) => set('q', e.target.value)} />
        <select aria-label="Sort by" value={sort} onChange={(e) => set('sort', e.target.value === 'new' ? '' : e.target.value)}>
          <option value="new">Newest</option>
          <option value="low">Price, low to high</option>
          <option value="high">Price, high to low</option>
        </select>
      </div>
      <div className="filters narrowing">
        <label className="check"><input type="checkbox" checked={inStock} onChange={(e) => set('stock', e.target.checked ? '1' : '')} />In stock</label>
        <div className="range" role="group" aria-label="Price in birr">
          <input type="number" min="0" inputMode="numeric" aria-label="Lowest price in birr" placeholder="Min birr" value={params.get('min') ?? ''} onChange={(e) => set('min', e.target.value)} />
          <input type="number" min="0" inputMode="numeric" aria-label="Highest price in birr" placeholder="Max birr" value={params.get('max') ?? ''} onChange={(e) => set('max', e.target.value)} />
        </div>
      </div>
      <h2 className="unseen">Products</h2>
      <p className="muted" role="status">{found.length} {found.length === 1 ? 'product' : 'products'}</p>
      {found.length > 0
        ? <div className="grid">{found.slice(0, count).map((p, i) => <ProductCard key={p.id} product={p} eager={i < 4} />)}</div>
        : <div className="empty"><p>{products.length ? 'No products match.' : 'New products are on their way.'}</p>{products.length > 0 && <button className="button" type="button" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}</div>}
      {found.length > count && <button className="button more" type="button" onClick={() => set('show', String(count + PAGE))}>Show more</button>}
    </section>
  )
}
