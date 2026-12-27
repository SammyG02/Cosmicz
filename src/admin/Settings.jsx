import { useCallback, useEffect, useState } from 'react'
import { useProducts } from '../products.jsx'
import { infoPages, unit } from '../shop.js'

const retry = 'Not saved. Check your connection and try again.'
// Turns a pasted link into the name it points to.
const handle = (text) => text.trim().replace(/^.*facebook\.com\/people\/[^/]+\/(\d+).*$/i, '$1').replace(/^.*profile\.php\?id=(\d+).*$/i, '$1').replace(/^https?:\/\//i, '').replace(/^(www\.)?[a-z.]+\.(com|me)\//i, '').replace(/^@/, '').replace(/[/?].*$/, '')

function Details({ supabase, settings, changed }) {
  const [message, setMessage] = useState('')
  async function save(event) {
    event.preventDefault()
    const values = Object.fromEntries([...new FormData(event.currentTarget)].map(([k, v]) => [k, v.trim()]))
    for (const name of ['telegram', 'instagram', 'tiktok', 'facebook']) values[name] = handle(values[name])
    if (['telegram', 'instagram', 'tiktok', 'facebook'].some((name) => /\s/.test(values[name]))) {
      return setMessage('Not saved. Social names can’t contain spaces. Paste the link to your page instead.')
    }
    setMessage('')
    const { data, error } = await supabase.from('settings').update(values).eq('id', true).select('id')
    setMessage(error || !data.length ? retry : 'Saved.')
    if (!error) changed()
  }
  const field = (name, label, props) => <label>{label}<input name={name} defaultValue={settings[name]} maxLength="200" {...props} /></label>
  return (
    <form onSubmit={save}>
      <h2>Shop details</h2>
      <p className="muted">Customers see only what you fill in here.</p>
      {field('phone', 'Phone', { type: 'tel' })}
      {field('email', 'Email', { type: 'email' })}
      {field('telegram', 'Telegram link or username')}
      {field('instagram', 'Instagram link or username')}
      {field('tiktok', 'TikTok link or username')}
      {field('facebook', 'Facebook page link or username')}
      <label>Address<textarea name="address" rows="2" defaultValue={settings.address} maxLength="300" /></label>
      {Object.entries(infoPages).map(([page, name]) => (
        <label key={page}>{name}<textarea name={page} rows="4" defaultValue={settings[page]} maxLength="5000" /></label>
      ))}
      <button className="button" type="submit">Save details</button>
      <p role="status">{message}</p>
    </form>
  )
}

function DeliveryOptions({ supabase, options, changed }) {
  const [message, setMessage] = useState('')
  async function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const { name, fee } = Object.fromEntries(new FormData(form))
    if (!name.trim()) return
    const { error } = await supabase.from('delivery_options').insert({ name: name.trim(), fee: Math.round(Number(fee) * unit), position: options.length })
    setMessage(error ? (error.code === '23505' ? `${name.trim()} is already in the list.` : retry) : `${name.trim()} was added.`)
    if (!error) { form.reset(); changed() }
  }
  async function change(option, input) {
    const fee = input.value
    if (fee === '' || !(Number(fee) >= 0)) { input.value = option.fee / unit; return }
    if (Math.round(Number(fee) * unit) === option.fee) return
    const { error } = await supabase.from('delivery_options').update({ fee: Math.round(Number(fee) * unit) }).eq('id', option.id)
    setMessage(error ? retry : `The price for ${option.name} was saved.`)
    if (!error) changed()
  }
  async function remove(option) {
    const { error } = await supabase.from('delivery_options').delete().eq('id', option.id)
    setMessage(error ? retry : `${option.name} was removed.`)
    if (!error) changed()
  }
  return (
    <section>
      <h2>Delivery prices</h2>
      <p className="muted">Add each area you deliver to and its price in birr. With no areas, checkout says you will tell customers the cost by phone.</p>
      <ul className="plain-list">
        {options.map((o) => (
          <li className="row" key={o.id}><span>{o.name}</span>
            <span className="inline"><input type="number" min="0" step="0.01" aria-label={`Price for ${o.name} in birr`} defaultValue={o.fee / unit} onBlur={(e) => change(o, e.target)} />
              <button className="plain" type="button" aria-label={`Remove ${o.name}`} onClick={() => remove(o)}>Remove</button></span></li>
        ))}
      </ul>
      <form className="inline-form" onSubmit={add}>
        <label>Area<input name="name" maxLength="80" required /></label>
        <label>Price in birr<input name="fee" type="number" min="0" max="100000" step="0.01" required /></label>
        <button className="button" type="submit">Add</button>
      </form>
      <p role="status">{message}</p>
    </section>
  )
}

function Categories({ supabase, categories, changed }) {
  const [message, setMessage] = useState('')
  const explain = (error, name) => (error.code === '23505' ? `${name} already exists.` : error.code === '23503' ? `${name} still has products. Move them to another category first.` : retry)
  async function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const name = form.elements.name.value.trim()
    if (!name) return
    const { error } = await supabase.from('categories').insert({ name, position: Math.max(0, ...categories.map((c) => c.position)) + 1 })
    setMessage(error ? explain(error, name) : `${name} was added.`)
    if (!error) { form.reset(); changed() }
  }
  async function rename(category, input) {
    const name = input.value.trim()
    if (!name || name === category.name) { input.value = category.name; return }
    const { error } = await supabase.from('categories').update({ name }).eq('name', category.name)
    setMessage(error ? explain(error, name) : `${category.name} is now ${name}.`)
    if (error) input.value = category.name
    else changed()
  }
  async function remove(name) {
    const { error } = await supabase.from('categories').delete().eq('name', name)
    setMessage(error ? explain(error, name) : `${name} was removed.`)
    if (!error) changed()
  }
  return (
    <section>
      <h2>Categories</h2>
      <p className="muted">Change a name here and its products move with it.</p>
      <ul className="plain-list">
        {categories.map((c) => (
          <li className="row" key={c.name}><input aria-label={`Name of ${c.name}`} defaultValue={c.name} maxLength="40" onBlur={(e) => rename(c, e.target)} />
            <button className="plain" type="button" aria-label={`Remove ${c.name}`} onClick={() => remove(c.name)}>Remove</button></li>
        ))}
      </ul>
      <form className="inline-form" onSubmit={add}>
        <label>New category<input name="name" maxLength="40" required /></label>
        <button className="button" type="submit">Add</button>
      </form>
      <p role="status">{message}</p>
    </section>
  )
}

function Password({ supabase }) {
  const [message, setMessage] = useState('')
  async function save(event) {
    event.preventDefault()
    const form = event.currentTarget
    const { password, again } = Object.fromEntries(new FormData(form))
    if (password !== again) return setMessage('The two passwords are not the same.')
    const { error } = await supabase.auth.updateUser({ password })
    if (!error) form.reset()
    setMessage(!error ? 'Your password was changed.'
      : error.code === 'same_password' ? 'That is already your password.'
        : error.code === 'weak_password' ? 'Choose a stronger password.'
          : error.code === 'reauthentication_needed' ? 'Log out, log in again, then change it.'
            : 'Not changed. Check your connection and try again.')
  }
  return (
    <form onSubmit={save}>
      <h2>Your password</h2>
      <label>New password, at least 10 characters<input name="password" type="password" autoComplete="new-password" minLength="10" required /></label>
      <label>New password again<input name="again" type="password" autoComplete="new-password" minLength="10" required /></label>
      <button className="button" type="submit">Change password</button>
      <p role="status">{message}</p>
    </form>
  )
}

export default function Settings({ supabase }) {
  const { reload } = useProducts()
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    const answers = await Promise.all([
      supabase.from('settings').select('*'),
      supabase.from('delivery_options').select('*').order('position').order('name'),
      supabase.from('categories').select('*').order('position').order('name'),
    ])
    if (answers.some((a) => a.error)) return setFailed(true)
    const [settings, delivery, categories] = answers.map((a) => a.data)
    setData({ settings: settings[0], delivery, categories })
    setFailed(false)
  }, [supabase])
  useEffect(() => { load() }, [load])

  const changed = () => { load(); reload() }
  if (failed && !data) return <section className="section"><p className="error" role="alert">Could not load the settings. Check your connection and reload the page.</p></section>
  if (!data) return <section className="section"><p className="muted">Loading</p></section>
  return (
    <section className="section narrow settings">
      <h1>Settings</h1>
      {failed && <p className="error" role="alert">Could not refresh this page. What you typed is still here. Check your connection.</p>}
      <DeliveryOptions supabase={supabase} options={data.delivery} changed={changed} />
      <Categories supabase={supabase} categories={data.categories} changed={changed} />
      <Details supabase={supabase} settings={data.settings} changed={changed} />
      <Password supabase={supabase} />
    </section>
  )
}
