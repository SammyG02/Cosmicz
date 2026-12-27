import { useProducts } from '../products.jsx'

// Shows a page only once the products it needs have arrived.
export default function Loaded({ children }) {
  const { loading, failed, reload } = useProducts()
  if (loading) {
    return (
      <section className="section loading-page" role="status" aria-label="Loading">
        <div className="grid">{[1, 2, 3, 4].map((n) => <div className="photo waiting" key={n} />)}</div>
      </section>
    )
  }
  if (failed) {
    return <section className="section empty"><h1>We can’t load the shop</h1><p>Check your connection and try again.</p><button className="button" type="button" onClick={reload}>Try again</button></section>
  }
  return children
}
