import { createContext, useContext, useEffect, useState } from 'react'
import { findProduct, MAX } from './shop.js'

const KEY = 'cosmicz-bag'
const BagContext = createContext(null)

// Saved data can be missing, damaged, or refer to products no longer sold.
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {}
    return Object.fromEntries(
      Object.entries(saved).filter(([id, n]) => findProduct(id) && Number.isInteger(n) && n > 0 && n <= MAX),
    )
  } catch {
    return {}
  }
}

export function BagProvider({ children }) {
  const [items, setItems] = useState(load)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* private browsing */ }
  }, [items])

  const setQuantity = (id, change) =>
    setItems((now) => {
      const wanted = typeof change === 'function' ? change(now[id] ?? 0) : change
      const { [id]: _, ...rest } = now
      return wanted > 0 ? { ...now, [id]: Math.min(wanted, MAX) } : rest
    })

  const lines = Object.entries(items).map(([id, quantity]) => ({ product: findProduct(id), quantity }))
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
