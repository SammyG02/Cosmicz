import { Link } from 'react-router'
import Loaded from '../components/Loaded.jsx'
import ProductCard from '../components/ProductCard.jsx'
import Title from '../components/Title.jsx'
import { photoSizes, useProducts } from '../products.jsx'

function Row({ title, products }) {
  return (
    <section className="section">
      <div className="row heading"><h2>{title}</h2><Link className="text-link" to="/shop">See all</Link></div>
      <div className="grid">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
    </section>
  )
}

export default function Home() {
  const { products, categories, settings } = useProducts()
  // A shop with only a few products shows them once, in one row.
  const small = products.length <= 4
  const featured = small ? [] : products.filter((p) => p.featured).slice(0, 4)
  const newest = products.filter((p) => !featured.includes(p)).slice(0, 4)
  const tiles = small ? [] : categories.map((name) => ({ name, product: products.find((p) => p.category === name) }))
  return (
    <>
      <Title />
      <section className="hero">
        <img src="/images/smile.webp" srcSet="/images/smile-800.webp 800w, /images/smile.webp 960w" sizes="100vw" alt="" fetchPriority="high" />
        <div>
          <h1>Everyday care,<br />kept simple</h1>
          <p>Cosmetics and health care, delivered in Addis Ababa.</p>
          <Link className="button" to="/shop">Shop all products</Link>
        </div>
      </section>
      <Loaded>
        {featured.length > 0 && <Row title="Featured" products={featured} />}
        {newest.length > 0 && <Row title="New in the shop" products={newest} />}
        {tiles.length > 1 && (
          <section className="section">
            <h2>Shop by category</h2>
            <div className="grid">
              {tiles.map(({ name, product: p }) => (
                <Link className="category" key={name} to={`/shop?category=${encodeURIComponent(name)}`}>
                  <div className="photo"><img src={p.image} {...photoSizes(p.image, '(max-width: 860px) 50vw, 25vw')} alt="" width="800" height="1000" loading="lazy" /></div>
                  <h3>{name}</h3>
                </Link>
              ))}
            </div>
          </section>
        )}
        <section className="section steps">
          <h2>How ordering works</h2>
          <ol>
            <li><h3>Order here</h3><p>Fill your bag and tell us where you are. You don’t need an account.</p></li>
            <li><h3>We call you</h3><p>We confirm your order and the delivery by phone.{settings.delivery && <> <Link className="text-link" to="/delivery">Delivery</Link></>}</p></li>
            <li><h3>Pay when it arrives</h3><p>You pay in cash when you get your order.{settings.returns && <> <Link className="text-link" to="/returns">Returns</Link></>}</p></li>
          </ol>
        </section>
      </Loaded>
    </>
  )
}
