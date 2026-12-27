import { infoPages, shop } from '../src/shop.js'
import { escape, storefront } from './_server.js'

export async function GET() {
  let data
  try {
    data = await storefront()
  } catch (error) {
    console.error('Sitemap', error.message)
    return new Response('Please try again later.', { status: 503 })
  }
  const paths = [
    '/', '/shop',
    ...data.categories.filter((c) => data.products.some((p) => p.category === c)).map((c) => `/shop?category=${encodeURIComponent(c)}`),
    ...Object.keys(infoPages).filter((page) => data.settings[page]).map((page) => `/${page}`),
    ...data.products.map((p) => `/product/${encodeURIComponent(p.id)}`),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `<url><loc>${escape(shop.url + p)}</loc></url>`).join('\n')}\n</urlset>\n`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600' } })
}
