import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { photoSizes } from '../products.jsx'
import { money } from '../shop.js'

export default function Products({ supabase }) {
  const [products, setProducts] = useState(null)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState('')
  const saved = useLocation().state?.saved

  useEffect(() => {
    let current = true
    supabase.from('products').select('*').order('created_at', { ascending: false }).then(({ data, error }) => {
      if (!current) return
      if (error) setFailed(true)
      else setProducts(data)
    })
    return () => { current = false }
  }, [supabase])

  const words = search.trim().toLowerCase()
  const shown = products?.filter((p) => `${p.name} ${p.category}`.toLowerCase().includes(words))

  return (
    <section className="section">
      <div className="row heading"><h1>Products</h1><Link className="button" to="/admin/products/new">Add product</Link></div>
      <p className="notice" role="status">{saved && `${saved} was saved.`}</p>
      {failed && <p className="error" role="alert">Could not load the products. Check your connection and reload the page.</p>}
      {!products && !failed && <p className="muted">Loading</p>}
      {products?.length === 0 && <p className="muted">No products yet. Add your first one.</p>}
      {products?.length > 10 && <input className="find" type="search" aria-label="Find a product" placeholder="Find a product" value={search} onChange={(e) => setSearch(e.target.value)} />}
      {products?.length > 0 && !shown.length && <p className="muted">No products match.</p>}
      <ul className="stock-list">
        {shown?.map((p) => (
          <li key={p.id}>
            <Link to={`/admin/products/${p.id}`}>
              <span className="photo"><img src={p.image} {...photoSizes(p.image, '56px')} alt="" width="800" height="1000" loading="lazy" /></span>
              <span>{p.name}<br /><span className="muted">{[p.category, money(p.price)].filter(Boolean).join(', ')}</span></span>
              <span>{p.stock ? `${p.stock} in stock` : <strong>Sold out</strong>}{p.featured && <><br /><span className="muted">Featured</span></>}{!p.visible && <><br /><span className="muted">Hidden</span></>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
