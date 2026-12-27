import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { money } from '../shop.js'

export default function Products({ supabase }) {
  const [products, setProducts] = useState(null)
  const [failed, setFailed] = useState(false)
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

  return (
    <section className="section">
      <div className="row heading"><h1>Products</h1><Link className="button" to="/admin/products/new">Add product</Link></div>
      <p className="notice" role="status">{saved && `${saved} was saved.`}</p>
      {failed && <p className="error" role="alert">Could not load the products. Check your connection and reload the page.</p>}
      {!products && !failed && <p className="muted">Loading</p>}
      {products?.length === 0 && <p className="muted">No products yet. Add your first one.</p>}
      <ul className="stock-list">
        {products?.map((p) => (
          <li key={p.id}>
            <Link to={`/admin/products/${p.id}`}>
              <span className="photo"><img src={p.image} alt="" width="800" height="1000" loading="lazy" /></span>
              <span>{p.name}<br /><span className="muted">{[p.size, money(p.price)].filter(Boolean).join(', ')}</span></span>
              <span>{p.stock ? `${p.stock} in stock` : <strong>Sold out</strong>}{!p.visible && <><br /><span className="muted">Hidden</span></>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
