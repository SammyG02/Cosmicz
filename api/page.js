import { shop } from '../src/shop.js'
import { escape, storefront } from './_server.js'

// Apps such as Telegram and Facebook do not run JavaScript, so a shared product link
// needs its name, photo and price in the page itself. Everything else is the normal page.
export async function GET(request) {
  const here = new URL(request.url)
  const id = here.searchParams.get('id') ?? ''
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? here.host
  const scheme = host.startsWith('localhost') ? 'http' : 'https'
  const [page, products] = await Promise.all([
    fetch(`${scheme}://${host}/index.html`, { headers: { cookie: request.headers.get('cookie') ?? '' } }),
    storefront().then((s) => s.products, (error) => { console.error('Product page', error.message); return null }),
  ])
  if (!page.ok) return new Response('Please try again in a moment.', { status: 502 })
  let html = await page.text()
  const product = products?.find((p) => p.id === id)
  if (product) html = html.replace(/<!--meta-->[\s\S]*<!--\/meta-->/, () => tags(product))
  return new Response(html, {
    status: products && !product ? 404 : 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': products ? 'public, max-age=0, s-maxage=60' : 'no-store' },
  })
}

function tags(product) {
  const address = `${shop.url}/product/${encodeURIComponent(product.id)}`
  const about = (product.about || `${product.name} at ${shop.name}.`).replace(/\s+/g, ' ').slice(0, 160)
  const title = `${product.name} | ${shop.name}`
  const data = {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: about, category: product.category,
    image: [product.image, ...product.photos],
    offers: {
      '@type': 'Offer', url: address, price: (product.price / 100).toFixed(2), priceCurrency: shop.currency,
      availability: `https://schema.org/${product.stock > 0 ? 'InStock' : 'OutOfStock'}`,
    },
  }
  return `<title>${escape(title)}</title>
    <meta name="description" content="${escape(about)}" />
    <link rel="canonical" href="${escape(address)}" />
    <meta property="og:type" content="product" />
    <meta property="og:site_name" content="${escape(shop.name)}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(about)}" />
    <meta property="og:url" content="${escape(address)}" />
    <meta property="og:image" content="${escape(product.image)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
}
