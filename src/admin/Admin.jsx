import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router'
import { connected, key, url } from '../backend.js'
import Title from '../components/Title.jsx'
import { shop } from '../shop.js'
import Orders from './Orders.jsx'
import Overview from './Overview.jsx'
import ProductForm from './ProductForm.jsx'
import Products from './Products.jsx'
import Settings from './Settings.jsx'

const supabase = connected ? createClient(url, key) : null

function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setError(error.code === 'invalid_credentials' ? 'That email or password is not right.' : 'Could not log in. Check your connection and try again.')
  }
  return (
    <section className="section narrow">
      <h1>Shop admin</h1>
      <form onSubmit={submit}>
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Logging in' : 'Log in'}</button>
        <p role="alert" className="error">{error}</p>
      </form>
    </section>
  )
}

function Message({ title, children }) {
  return <section className="section empty"><h1>{title}</h1>{children}</section>
}

function Gate() {
  // undefined: still checking. null: logged out.
  const [user, setUser] = useState(undefined)
  const [access, setAccess] = useState('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) return
    let current = true
    setAccess('checking')
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (current) setAccess(error ? 'failed' : data ? 'yes' : 'no')
    })
    return () => { current = false }
  }, [user, attempt])

  const signOut = <button className="plain" type="button" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Log out</button>
  if (user === undefined) return null
  if (!user) return <Login />
  if (access === 'checking') return <Message title="Loading" />
  if (access === 'failed') {
    return <Message title="Could not reach the shop"><button className="button" type="button" onClick={() => setAttempt(attempt + 1)}>Try again</button>{signOut}</Message>
  }
  if (access === 'no') return <Message title="No access"><p>This login has not been made an admin of the shop.</p>{signOut}</Message>

  return (
    <>
      <nav className="admin-nav" aria-label="Admin">
        <NavLink to="/admin" end>Overview</NavLink>
        <NavLink to="/admin/orders">Orders</NavLink>
        <NavLink to="/admin/products">Products</NavLink>
        <NavLink to="/admin/settings">Settings</NavLink>
        {signOut}
      </nav>
      <Routes>
        <Route path="admin" element={<Overview supabase={supabase} />} />
        <Route path="admin/orders" element={<Orders supabase={supabase} />} />
        <Route path="admin/products" element={<Products supabase={supabase} />} />
        <Route path="admin/products/:id" element={<ProductForm supabase={supabase} />} />
        <Route path="admin/settings" element={<Settings supabase={supabase} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </>
  )
}

export default function Admin() {
  return (
    <>
      <Title hidden>Admin</Title>
      <header className="header"><div className="bar"><Link className="logo" to="/admin">{shop.name}</Link><div className="actions"><Link to="/">View shop</Link></div></div></header>
      <main id="main" tabIndex={-1}>
        {connected ? <Gate /> : <Message title="Supabase is not connected"><p>Follow “Connecting Supabase” in README.md first.</p></Message>}
      </main>
    </>
  )
}
