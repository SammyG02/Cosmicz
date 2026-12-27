import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useBag } from '../bag.jsx'
import Price from '../components/Price.jsx'
import ProductCard from '../components/ProductCard.jsx'
import Quantity from '../components/Quantity.jsx'
import Title from '../components/Title.jsx'
import { limit, photoSizes, useProducts } from '../products.jsx'
import NotFound from './NotFound.jsx'

function Gallery({ product }) {
  const photos = [product.image, ...product.photos]
  const [shown, setShown] = useState(0)
  return (
    <div className="gallery">
      <div className="photo"><img src={photos[shown]} {...photoSizes(photos[shown], '(max-width: 860px) 100vw, 55vw')} alt={product.name} width="800" height="1000" /></div>
      {photos.length > 1 && (
        <div className="thumbs" role="group" aria-label="Photos">
          {photos.map((photo, i) => (
            <button key={photo} type="button" aria-label={`Photo ${i + 1} of ${photos.length}`} aria-pressed={i === shown} onClick={() => setShown(i)}>
              <img src={photo} {...photoSizes(photo, '72px')} alt="" width="72" height="90" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Details({ product }) {
  const { add } = useBag()
  const { products, settings } = useProducts()
  const [optionId, setOptionId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [missing, setMissing] = useState(false)
  const option = product.variants.find((v) => v.id === optionId)
  const max = limit(option ?? product)
  const amount = Math.max(1, Math.min(quantity, max))
  const left = product.variants.length ? option?.stock : product.stock
  const others = products
    .filter((p) => p.id !== product.id)
    .sort((a, b) => (b.category === product.category) - (a.category === product.category))
    .slice(0, 4)

  function submit(event) {
    event.preventDefault()
    if (product.variants.length && !option) return setMissing(true)
    add(product, option, amount)
  }

  return (
    <>
      <Title description={product.about}>{product.name}</Title>
      <section className="product">
        <Gallery product={product} />
        <div className="info">
          <Link className="text-link" to={`/shop?category=${encodeURIComponent(product.category)}`}>{product.category}</Link>
          <h1>{product.name}</h1>
          <Price product={product} option={option} />
          {product.size && !product.variants.length && <p className="muted">{product.size}</p>}
          {product.about && <p className="lines-kept about">{product.about}</p>}
          {product.stock > 0 ? (
            <form onSubmit={submit}>
              {product.variants.length > 0 && (
                <fieldset aria-describedby={missing ? 'choose' : undefined}>
                  <legend>Choose an option</legend>
                  <div className="choices">
                    {product.variants.map((v) => (
                      <label key={v.id}>
                        <input type="radio" name="option" value={v.id} checked={v.id === optionId} disabled={!v.stock} onChange={() => { setOptionId(v.id); setMissing(false) }} />
                        <span>{v.name}{!v.stock && ', sold out'}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {left > 0 && left <= 5 && <p className="stock">Only {left} left</p>}
              <div className="buy">
                <Quantity value={amount} max={max} name={product.name} onChange={setQuantity} />
                <button className="button" type="submit">Add to bag</button>
              </div>
              <p role="alert" id="choose" className="error">{missing && 'Choose an option first.'}</p>
            </form>
          ) : <p className="stock">Sold out</p>}
          {product.use && <details open><summary>How to use</summary><p className="lines-kept">{product.use}</p></details>}
          {settings.delivery && <details><summary>Delivery</summary><p className="lines-kept">{settings.delivery}</p></details>}
          {settings.returns && <details><summary>Returns</summary><p className="lines-kept">{settings.returns}</p></details>}
        </div>
      </section>
      {others.length > 0 && <section className="section">
        <h2>You might also need</h2>
        <div className="grid">{others.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </section>}
    </>
  )
}

export default function Product() {
  const { findProduct } = useProducts()
  const product = findProduct(useParams().id)
  return product ? <Details key={product.id} product={product} /> : <NotFound />
}
