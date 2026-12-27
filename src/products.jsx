import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { connected, key, url } from './backend.js'
import { MAX } from './shop.js'

const ProductsContext = createContext(null)
const nothing = { products: [], categories: [], delivery: [], settings: {} }

async function fetchShop() {
  if (!connected) throw new Error('Supabase is not connected. See README.md.')
  const response = await fetch(`${url}/rest/v1/rpc/storefront`, { headers: { apikey: key } })
  if (!response.ok) throw new Error(`Shop answered ${response.status}`)
  return response.json()
}

export function ProductsProvider({ children }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  const reload = useCallback(async () => {
    setFailed(false)
    try {
      setData(await fetchShop())
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
  }, [])
  useEffect(() => { reload() }, [reload])

  const { products, ...rest } = data ?? nothing
  const value = {
    ...rest,
    products,
    // Customers only see categories that have something in them.
    categories: rest.categories.filter((c) => products.some((p) => p.category === c)),
    loading: !data && !failed,
    failed: !data && failed,
    reload,
    findProduct: (id) => products.find((p) => p.id === id),
  }
  return <ProductsContext value={value}>{children}</ProductsContext>
}

export const useProducts = () => useContext(ProductsContext)

// Most of this product or option that one order can contain.
export const limit = ({ stock }) => Math.min(MAX, stock)

export const onSale = (p) => !p.variants.length && p.compare_price > p.price

// Photos uploaded at /admin are saved in two sizes. Phones only download the small one.
export const photoSizes = (address, sizes) =>
  /-1200\.jpg$/.test(address) ? { srcSet: `${address.replace(/-1200\.jpg$/, '-600.jpg')} 600w, ${address} 1200w`, sizes } : {}
