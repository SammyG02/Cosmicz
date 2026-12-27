import { lazy, Suspense, useEffect } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useSearchParams } from 'react-router'
import { connected } from './backend.js'
import { useBag } from './bag.jsx'
import Loaded from './components/Loaded.jsx'
import { categories, shop } from './shop.js'
import Home from './pages/Home.jsx'
import Shop from './pages/Shop.jsx'
import Product from './pages/Product.jsx'
import Bag from './pages/Bag.jsx'
import Checkout from './pages/Checkout.jsx'
import NotFound from './pages/NotFound.jsx'

// Shoppers never download the admin code.
const Admin = lazy(() => import('./admin/Admin.jsx'))

function Header() {
  const { count } = useBag()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const current = pathname === '/shop' ? params.get('category') : null
  return (
    <header className="header">
      <Link className="logo" to="/">{shop.name}</Link>
      <nav aria-label="Main">
        {categories.map((c) => (
          <Link key={c} to={`/shop?category=${c}`} aria-current={current === c ? 'page' : undefined}>{c}</Link>
        ))}
      </nav>
      <NavLink to="/bag" aria-label={`Bag, ${count} ${count === 1 ? 'item' : 'items'}`}>Bag ({count})</NavLink>
    </header>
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
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="footer">
        <span>© {new Date().getFullYear()} {shop.name}</span>
        {!connected && <span>Products, photos and prices are samples.</span>}
      </footer>
    </>
  )
}
