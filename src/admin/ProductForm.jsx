import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useProducts } from '../products.jsx'
import { categories, unit } from '../shop.js'

// Phone photos are several megabytes. This makes them small enough to load quickly.
async function shrink(file) {
  const picture = await createImageBitmap(file)
  const scale = Math.min(1, 1200 / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  const paint = canvas.getContext('2d')
  paint.fillStyle = '#fff'
  paint.fillRect(0, 0, canvas.width, canvas.height)
  paint.drawImage(picture, 0, 0, canvas.width, canvas.height)
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('No picture'))), 'image/jpeg', 0.85))
}

const newId = (name) =>
  `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'product'}-${crypto.randomUUID().slice(0, 5)}`

function Form({ supabase, product }) {
  const navigate = useNavigate()
  const { reload } = useProducts()
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState(product?.image)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!photo) return
    const address = URL.createObjectURL(photo)
    setPreview(address)
    return () => URL.revokeObjectURL(address)
  }, [photo])

  async function choose(event) {
    const file = event.target.files[0]
    if (!file) return
    setError('')
    try {
      setPhoto(await shrink(file))
    } catch {
      event.target.value = ''
      setError('That photo could not be opened. Try a JPG or PNG.')
    }
  }

  async function save(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    const values = {
      name: form.name.trim(),
      category: form.category,
      size: form.size.trim(),
      price: Math.round(Number(form.price) * unit),
      stock: Number(form.stock),
      about: form.about.trim(),
      use: form.use.trim(),
      visible: form.visible === 'on',
    }
    if (!values.name) return setError('Enter a name.')
    if (!photo && !product) return setError('Add a photo.')
    setBusy(true)
    setError('')
    try {
      if (photo) {
        const path = `${crypto.randomUUID()}.jpg`
        const bucket = supabase.storage.from('products')
        const { error } = await bucket.upload(path, photo, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (error) throw error
        values.image = bucket.getPublicUrl(path).data.publicUrl
      }
      if (product) {
        let update = supabase.from('products')
        if (values.stock === product.stock) {
          // Not touched here, so leave it alone: an order may have lowered it since.
          delete values.stock
          update = update.update(values).eq('id', product.id)
        } else {
          update = update.update(values).eq('id', product.id).eq('stock', product.stock)
        }
        const { data, error } = await update.select('id')
        if (error) throw error
        if (!data.length) {
          setBusy(false)
          return setError('Not saved: the stock changed while you were editing, probably because of a new order. Reload this page and enter the stock again.')
        }
      } else {
        const { error } = await supabase.from('products').insert({ id: newId(values.name), ...values })
        if (error) throw error
      }
      reload()
      navigate('/admin/products', { state: { saved: values.name } })
    } catch (error) {
      console.error(error)
      setBusy(false)
      setError('Not saved. Check your connection and try again.')
    }
  }

  return (
    <section className="section narrow">
      <h1>{product ? product.name : 'Add product'}</h1>
      <form onSubmit={save}>
        <label>Photo
          {preview && <span className="photo preview"><img src={preview} alt="" /></span>}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} />
        </label>
        <label>Name<input name="name" defaultValue={product?.name} maxLength="80" required /></label>
        <label>Category<select name="category" defaultValue={product?.category}>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Size, such as 50 ml (optional)<input name="size" defaultValue={product?.size} maxLength="40" /></label>
        <label>Price in birr<input name="price" type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" defaultValue={product && product.price / unit} required /></label>
        <label>Number in stock<input name="stock" type="number" inputMode="numeric" min="0" max="100000" step="1" defaultValue={product?.stock} required /></label>
        <label>Description<textarea name="about" rows="3" defaultValue={product?.about} maxLength="1000" /></label>
        <label>How to use (optional)<textarea name="use" rows="2" defaultValue={product?.use} maxLength="1000" /></label>
        <label className="option"><input type="checkbox" name="visible" defaultChecked={product?.visible ?? true} /><span>Show in the shop</span></label>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Saving' : 'Save'}</button>
        <Link className="text-link" to="/admin/products">Cancel</Link>
        <p role="alert" className="error">{error}</p>
      </form>
    </section>
  )
}

export default function ProductForm({ supabase }) {
  const { id } = useParams()
  const [product, setProduct] = useState(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (id === 'new') return
    let current = true
    supabase.from('products').select('*').eq('id', id).then(({ data, error }) => {
      if (!current) return
      if (error) setProblem('Could not load this product. Check your connection and reload the page.')
      else if (!data.length) setProblem('This product does not exist.')
      else setProduct(data[0])
    })
    return () => { current = false }
  }, [supabase, id])

  if (id === 'new') return <Form supabase={supabase} />
  if (product) return <Form supabase={supabase} product={product} />
  return <section className="section"><p role="status">{problem || 'Loading'}</p></section>
}
