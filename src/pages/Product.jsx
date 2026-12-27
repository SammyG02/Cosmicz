import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useBag } from '../bag.jsx'
import ProductCard from '../components/ProductCard.jsx'
import Quantity from '../components/Quantity.jsx'
import Title from '../components/Title.jsx'
import { findProduct, money, products } from '../shop.js'
import NotFound from './NotFound.jsx'

function Details({ product }) {
  const { add } = useBag()
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const others = products
    .filter((p) => p.id !== product.id)
    .sort((a, b) => (b.category === product.category) - (a.category === product.category))
    .slice(0, 4)

  return (
    <>
      <Title>{product.name}</Title>
      <section className="product">
        <div className="photo"><img src={`/images/${product.image}`} alt={product.name} width="800" height="1000" /></div>
        <div className="info">
          <Link className="text-link" to={`/shop?category=${product.category}`}>{product.category}</Link>
          <h1>{product.name}</h1>
          <p className="price">{money(product.price)} <span className="muted">{product.size}</span></p>
          <p>{product.about}</p>
          <div className="buy">
            <Quantity value={quantity} name={product.name} onChange={(n) => { setQuantity(n); setAdded(false) }} />
            <button className="button" type="button" onClick={() => { add(product.id, quantity); setAdded(true) }}>Add to bag</button>
          </div>
          <p role="status" className="added">{added && <>Added to your bag. <Link className="text-link" to="/bag">View bag</Link></>}</p>
          <h2>How to use</h2>
          <p>{product.use}</p>
        </div>
      </section>
      <section className="section">
        <h2>You might also need</h2>
        <div className="grid">{others.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </section>
    </>
  )
}

export default function Product() {
  const product = findProduct(useParams().id)
  return product ? <Details key={product.id} product={product} /> : <NotFound />
}
