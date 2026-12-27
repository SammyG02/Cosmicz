import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { limit, useProducts } from './products.jsx'
import { MAX } from './shop.js'

const KEY = 'cosmicz-bag'
const BagContext = createContext(null)

// A line is known by its product, plus the option if the product has any.
export const lineKey = (product, option) => (option ? `${product.id}|${option.id}` : product.id)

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
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* private browsing */ }
  }, [items])

  // Keeps the bag the same in every open tab.
  useEffect(() => {
    const onStorage = (event) => { if (event.key === KEY) setItems(load()) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // What a line points to, or null if it is no longer sold in that form.
  const resolve = (key) => {
    const [id, optionId] = key.split('|')
    const product = findProduct(id)
    if (!product) return null
    const option = product.variants.find((v) => v.id === optionId) ?? null
    if (product.variants.length ? !option : optionId) return null
    return { key, product, option, detail: option?.name ?? product.size, price: (option ?? product).price, max: limit(option ?? product) }
  }

  const setQuantity = (key, change) =>
    setItems((now) => {
      const { [key]: before = 0, ...rest } = now
      const wanted = Math.min(typeof change === 'function' ? change(before) : change, resolve(key)?.max ?? MAX)
      return wanted > 0 ? { ...now, [key]: wanted } : rest
    })

  // Stock can fall after something was added, so a line never asks for more than is left.
  // Products no longer sold are left out. `reduced` lets the bag page say what happened.
  const lines = Object.entries(items).flatMap(([key, wanted]) => {
    const line = resolve(key)
    if (!line) return []
    const quantity = Math.min(wanted, line.max)
    return [{ ...line, quantity, reduced: quantity < wanted }]
  })

  const value = {
    lines,
    count: lines.reduce((sum, l) => sum + l.quantity, 0),
    total: lines.reduce((sum, l) => sum + l.quantity * l.price, 0),
    add(product, option, quantity = 1) {
      const key = lineKey(product, option)
      const already = lines.find((l) => l.key === key)?.quantity ?? 0
      const room = limit(option ?? product) - already
      const name = option ? `${product.name}, ${option.name}` : product.name
      if (room > 0) setQuantity(key, already + quantity)
      setNotice({
        id: Date.now(),
        text: room <= 0 ? `Your bag already has all the ${name} you can order.`
          : room < quantity ? `Only ${room} more of ${name} could be added.`
            : `${name} is in your bag.`,
      })
    },
    setQuantity,
    clear: () => setItems({}),
    notice,
    dismiss: useCallback(() => setNotice(null), []),
  }
  return <BagContext value={value}>{children}</BagContext>
}

export const useBag = () => useContext(BagContext)
