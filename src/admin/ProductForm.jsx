import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { photoSizes, useProducts } from '../products.jsx'
import { unit } from '../shop.js'

const MOST_PHOTOS = 6

// Phone photos are several megabytes. Each is saved in two sizes that load quickly.
async function shrink(file) {
  const picture = await createImageBitmap(file)
  const draw = (longest) => {
    const scale = Math.min(1, longest / Math.max(picture.width, picture.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(picture.width * scale)
    canvas.height = Math.round(picture.height * scale)
    const paint = canvas.getContext('2d')
    paint.fillStyle = '#fff'
    paint.fillRect(0, 0, canvas.width, canvas.height)
    paint.drawImage(picture, 0, 0, canvas.width, canvas.height)
    return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('No picture'))), 'image/jpeg', 0.82))
  }
  const [large, small] = await Promise.all([draw(1500), draw(750)])
  return { large, small, preview: URL.createObjectURL(small) }
}

// The widths in the names are those of a 4:5 photo.
async function upload(supabase, { large, small }) {
  const bucket = supabase.storage.from('products')
  const name = crypto.randomUUID()
  const options = { contentType: 'image/jpeg', cacheControl: '31536000' }
  const results = await Promise.all([bucket.upload(`${name}-1200.jpg`, large, options), bucket.upload(`${name}-600.jpg`, small, options)])
  for (const { error } of results) if (error) throw error
  return bucket.getPublicUrl(`${name}-1200.jpg`).data.publicUrl
}

const newId = (name) =>
  `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'product'}-${crypto.randomUUID().slice(0, 5)}`

const santim = (birr) => Math.round(Number(birr) * unit)

function Form({ supabase, product, categories }) {
  const navigate = useNavigate()
  const { reload } = useProducts()
  // A photo is either an address that is already saved, or a new one waiting to be uploaded.
  const [photos, setPhotos] = useState(product ? [product.image, ...product.photos] : [])
  const [options, setOptions] = useState(() => (product?.variants ?? []).map((v) => ({ key: v.id, id: v.id, name: v.name, price: v.price / unit, stock: v.stock, stock_was: v.stock })))
  // Used only without options, but kept while there are some, so nothing typed is lost.
  const [single, setSingle] = useState({
    size: product?.size ?? '', price: product ? product.price / unit : '',
    compare: product?.compare_price ? product.compare_price / unit : '', stock: product?.stock ?? '',
  })
  const field = (name) => ({ value: single[name], onChange: (e) => setSingle((now) => ({ ...now, [name]: e.target.value })) })
  const [preparing, setPreparing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Kept for every try, so a save whose answer got lost is not added twice.
  const id = useRef(product?.id)

  async function choose(event) {
    const input = event.target
    const files = [...input.files]
    const room = MOST_PHOTOS - photos.length
    setError('')
    setPreparing(true)
    const results = await Promise.allSettled(files.slice(0, room).map(shrink))
    input.value = ''
    setPhotos((now) => [...now, ...results.filter((r) => r.status === 'fulfilled').map((r) => r.value)])
    setPreparing(false)
    const unreadable = results.filter((r) => r.status === 'rejected').length
    setError([
      unreadable && `${unreadable === 1 ? 'One photo' : `${unreadable} photos`} could not be opened. Try a JPG or PNG.`,
      files.length > room && `A product can have ${MOST_PHOTOS} photos, so the last ${files.length - room} were left out.`,
    ].filter(Boolean).join(' '))
  }

  const change = (key, values) => setOptions((now) => now.map((o) => (o.key === key ? { ...o, ...values } : o)))

  async function save(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const name = form.name.trim()
    if (!name) return setError('Enter a name.')
    if (!photos.length) return setError('Add a photo.')
    if (options.some((o) => !o.name.trim())) return setError('Give every option a name.')
    const price = options.length ? null : santim(single.price)
    const compare = !options.length && single.compare ? santim(single.compare) : null
    if (compare !== null && compare <= price) return setError('The old price must be higher than the price.')
    setBusy(true)
    setError('')
    try {
      const saved = await Promise.all(photos.map((p) => (typeof p === 'string' ? p : upload(supabase, p))))
      // If saving fails after this, trying again will not upload the photos twice.
      setPhotos(saved)
      const { error } = await supabase.rpc('save_product', {
        p: {
          id: (id.current ??= newId(name)),
          name, price, compare_price: compare,
          category: form.category, size: options.length ? '' : single.size.trim(),
          stock: options.length ? null : Number(single.stock), stock_was: product?.stock ?? null,
          image: saved[0], photos: saved.slice(1),
          about: form.about.trim(), use: form.use.trim(),
          featured: form.featured === 'on', visible: form.visible === 'on',
          variants: options.map((o) => ({ id: o.id, name: o.name.trim(), price: santim(o.price), stock: Number(o.stock), stock_was: o.stock_was })),
        },
      })
      if (error) throw error
      reload()
      navigate('/admin/products', { state: { saved: name } })
    } catch (error) {
      console.error(error)
      setBusy(false)
      setError(error.message === 'stock_changed' ? 'Not saved: the stock changed while you were editing, probably because of a new order. Reload this page and enter the stock again.'
        : error.message === 'duplicate_option' ? 'Not saved: two options have the same name.'
          : 'Not saved. Check your connection and try again.')
    }
  }

  return (
    <section className="section narrow">
      <h1>{product ? product.name : 'Add product'}</h1>
      <form onSubmit={save}>
        <div>
          <p className="label" id="photos">Photos</p>
          <p className="muted">The first one is the main photo. Upright photos on a plain background look best.</p>
          <ul className="uploads" aria-labelledby="photos">
            {photos.map((p, i) => (
              <li key={p.preview ?? p}>
                <span className="photo"><img src={p.preview ?? p} {...(p.preview ? {} : photoSizes(p, '120px'))} alt={`Photo ${i + 1}`} /></span>
                {i > 0 && <button className="plain" type="button" aria-label={`Make main: photo ${i + 1}`} onClick={() => setPhotos([p, ...photos.filter((x) => x !== p)])}>Make main</button>}
                <button className="plain" type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(photos.filter((x) => x !== p))}>Remove</button>
              </li>
            ))}
          </ul>
          {photos.length < MOST_PHOTOS && <input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Add photos" disabled={preparing} onChange={choose} />}
          <p role="status">{preparing && 'Preparing photos'}</p>
        </div>
        <label>Name<input name="name" defaultValue={product?.name} maxLength="80" required /></label>
        <label>Category<select name="category" defaultValue={product?.category}>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        {options.length === 0 && (
          <>
            <label>Size, such as 50 ml (optional)<input name="size" {...field('size')} maxLength="40" /></label>
            <label>Price in birr<input name="price" type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" {...field('price')} required /></label>
            <label>Old price in birr, if it is on sale (optional)<input name="compare" type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" {...field('compare')} /></label>
            <label>Number in stock<input name="stock" type="number" inputMode="numeric" min="0" max="100000" step="1" {...field('stock')} required /></label>
          </>
        )}
        <fieldset>
          <legend>Options (optional)</legend>
          <p className="muted">For shades or sizes. Each has its own price and stock.</p>
          {options.map((o, i) => (
            <div className="option-row" key={o.key}>
              <label>Name<input value={o.name} maxLength="40" onChange={(e) => change(o.key, { name: e.target.value })} required /></label>
              <label>Birr<input type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" value={o.price} onChange={(e) => change(o.key, { price: e.target.value })} required /></label>
              <label>Stock<input type="number" inputMode="numeric" min="0" max="100000" step="1" value={o.stock} onChange={(e) => change(o.key, { stock: e.target.value })} required /></label>
              <button className="plain" type="button" aria-label={`Remove option ${o.name || i + 1}`} onClick={() => setOptions(options.filter((x) => x !== o))}>Remove</button>
            </div>
          ))}
          {options.length < 30 && <button className="add" type="button" onClick={() => setOptions([...options, { key: crypto.randomUUID(), name: '', price: options.at(-1)?.price ?? '', stock: '' }])}>Add option</button>}
        </fieldset>
        <label>Description<textarea name="about" rows="4" defaultValue={product?.about} maxLength="2000" /></label>
        <label>How to use (optional)<textarea name="use" rows="2" defaultValue={product?.use} maxLength="1000" /></label>
        <div>
          <label className="option"><input type="checkbox" name="visible" defaultChecked={product?.visible ?? true} /><span>Show in the shop</span></label>
          <label className="option"><input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} /><span>Feature on the home page</span></label>
        </div>
        <p role="alert" className="error">{error}</p>
        <button className="button" type="submit" disabled={busy || preparing}>{busy ? 'Saving' : 'Save'}</button>
        <Link className="text-link" to="/admin/products">Cancel</Link>
      </form>
    </section>
  )
}

export default function ProductForm({ supabase }) {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let current = true
    const isNew = id === 'new'
    Promise.all([
      supabase.from('categories').select('name').order('position').order('name'),
      isNew ? { data: [] } : supabase.from('products').select('*').eq('id', id),
      isNew ? { data: [] } : supabase.from('product_variants').select('*').eq('product_id', id).eq('active', true).order('position'),
    ]).then(([categories, products, variants]) => {
      if (!current) return
      if (categories.error || products.error || variants.error) setProblem('Could not load this product. Check your connection and reload the page.')
      else if (!isNew && !products.data.length) setProblem('This product does not exist.')
      else if (!categories.data.length) setProblem('Add a category in Settings first.')
      else setData({ id, categories: categories.data.map((c) => c.name), product: isNew ? undefined : { ...products.data[0], variants: variants.data } })
    })
    return () => { current = false }
  }, [supabase, id])

  if (data?.id === id) return <Form key={id} supabase={supabase} {...data} />
  return <section className="section"><p role="status">{problem || 'Loading'}</p></section>
}
