import { createContext, useContext, useEffect, useState } from 'react'
import { limit, useProducts } from './products.jsx'
import { MAX } from './shop.js'

const KEY = 'cosmicz-bag'
const BagContext = createContext(null)

// Saved data can be missing or damaged.
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {}
    return Object.fromEntries(Object.entries(saved).filter(([, n]) => Number.isInteger(n) && n > 0 && n <= MAX))
  } catch {
    return {}
  }
}

export function BagProvider({ children }) {
  const { findProduct } = useProducts()
  const [items, setItems] = useState(load)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* private browsing */ }
  }, [items])

  const setQuantity = (id, change) =>
    setItems((now) => {
      const wanted = typeof change === 'function' ? change(now[id] ?? 0) : change
      const { [id]: _, ...rest } = now
      const product = findProduct(id)
      const allowed = Math.min(wanted, product ? limit(product) : MAX)
      return allowed > 0 ? { ...now, [id]: allowed } : rest
    })

  // Stock can fall after something was added, so a line never asks for more than is left.
  // Products no longer sold are left out. `reduced` lets the bag page say what happened.
  const lines = Object.entries(items).flatMap(([id, wanted]) => {
    const product = findProduct(id)
    if (!product) return []
    const quantity = Math.min(wanted, limit(product))
    return [{ product, quantity, reduced: quantity < wanted }]
  })
  const value = {
    lines,
    count: lines.reduce((sum, l) => sum + l.quantity, 0),
    total: lines.reduce((sum, l) => sum + l.quantity * l.product.price, 0),
    add: (id, quantity = 1) => setQuantity(id, (n) => n + quantity),
    setQuantity,
    clear: () => setItems({}),
  }
  return <BagContext value={value}>{children}</BagContext>
}

export const useBag = () => useContext(BagContext)
