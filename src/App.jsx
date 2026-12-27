import { lazy, Suspense, useEffect } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useSearchParams } from 'react-router'
import { useBag } from './bag.jsx'
import Loaded from './components/Loaded.jsx'
import Notice from './components/Notice.jsx'
import { useProducts } from './products.jsx'
import { infoPages, shop } from './shop.js'
import Home from './pages/Home.jsx'
import Shop from './pages/Shop.jsx'
import Product from './pages/Product.jsx'
import Bag from './pages/Bag.jsx'
import Checkout from './pages/Checkout.jsx'
import Contact, { contactLinks } from './pages/Contact.jsx'
import Info from './pages/Info.jsx'
import NotFound from './pages/NotFound.jsx'
import Track from './pages/Track.jsx'

// Shoppers never download the admin code.
const Admin = lazy(() => import('./admin/Admin.jsx'))

function Header() {
  const { count } = useBag()
  const { categories } = useProducts()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const current = pathname === '/shop' ? params.get('category') : null
  return (
    <header className="header">
      <div className="bar">
        <Link className="logo" to="/">{shop.name}</Link>
        <div className="actions">
          <Link to="/shop" state={{ search: true }}>Search</Link>
          <NavLink to="/bag" aria-label={`Bag, ${count} ${count === 1 ? 'item' : 'items'}`}>Bag ({count})</NavLink>
        </div>
      </div>
      <nav aria-label="Categories">
        {categories.map((c) => (
          <Link key={c} to={`/shop?category=${encodeURIComponent(c)}`} aria-current={current === c ? 'page' : undefined}>{c}</Link>
        ))}
      </nav>
    </header>
  )
}

function Footer() {
  const { settings } = useProducts()
  const contacts = contactLinks(settings)
  return (
    <footer className="footer">
      <nav aria-label="Help">
        <Link to="/shop">All products</Link>
        <Link to="/track">Track an order</Link>
        {(contacts.length > 0 || settings.address) && <Link to="/contact">Contact</Link>}
        {Object.entries(infoPages).map(([page, name]) => settings[page] && <Link key={page} to={`/${page}`}>{name}</Link>)}
      </nav>
      <p>© {new Date().getFullYear()} {shop.name}</p>
    </footer>
  )
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  if (/^\/admin(\/|$)/.test(pathname)) return <Suspense fallback={null}><Admin /></Suspense>
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route index element={<Home />} />
          <Route path="shop" element={<Loaded><Shop /></Loaded>} />
          <Route path="product/:id" element={<Loaded><Product /></Loaded>} />
          <Route path="bag" element={<Loaded><Bag /></Loaded>} />
          <Route path="checkout" element={<Loaded><Checkout /></Loaded>} />
          <Route path="track" element={<Track />} />
          <Route path="order/:reference" element={<Track />} />
          <Route path="contact" element={<Loaded><Contact /></Loaded>} />
          {Object.keys(infoPages).map((page) => <Route key={page} path={page} element={<Loaded><Info page={page} /></Loaded>} />)}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <Notice />
    </>
  )
}
