import { Link } from 'react-router'
import ProductCard from '../components/ProductCard.jsx'
import Title from '../components/Title.jsx'
import Loaded from '../components/Loaded.jsx'
import { useProducts } from '../products.jsx'

export default function Home() {
  const { products } = useProducts()
  return (
    <>
      <Title />
      <section className="hero">
        <img src="/images/smile.jpg" alt="" fetchPriority="high" />
        <div>
          <h1>Everyday care,<br />kept simple</h1>
          <Link className="button" to="/shop">Shop all products</Link>
        </div>
      </section>
      <Loaded>
      {products.length > 0 && <section className="section">
        <div className="row heading"><h2>New in the shop</h2><Link className="text-link" to="/shop">See all</Link></div>
        <div className="grid">{products.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </section>}
      </Loaded>
    </>
  )
}
