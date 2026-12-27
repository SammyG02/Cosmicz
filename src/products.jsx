import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { connected, key, url } from './backend.js'
import { MAX, samples } from './shop.js'

const ProductsContext = createContext(null)

async function fetchProducts() {
  const response = await fetch(`${url}/rest/v1/products?select=*&visible=is.true&order=created_at.desc`, { headers: { apikey: key } })
  if (!response.ok) throw new Error(`Products answered ${response.status}`)
  return response.json()
}

// Until Supabase is connected the shop shows the samples, and checkout takes no orders.
export function ProductsProvider({ children }) {
  const [products, setProducts] = useState(() => (connected ? null : samples))
  const [failed, setFailed] = useState(false)

  const reload = useCallback(async () => {
    if (!connected) return
    setFailed(false)
    try {
      setProducts(await fetchProducts())
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
  }, [])
  useEffect(() => { reload() }, [reload])

  const value = {
    products: products ?? [],
    loading: !products && !failed,
    failed: !products && failed,
    reload,
    findProduct: (id) => products?.find((p) => p.id === id),
  }
  return <ProductsContext value={value}>{children}</ProductsContext>
}

export const useProducts = () => useContext(ProductsContext)

// Most of this product that one order can contain.
export const limit = (product) => Math.min(MAX, product.stock)
