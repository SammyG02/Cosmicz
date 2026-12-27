import { createClient } from '@supabase/supabase-js'

export const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

// The secret key skips every access rule, so this must only ever be used on the server.
export function database() {
  const { VITE_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env
  if (!url || !secret) return null
  return createClient(url.trim().replace(/\/(rest\/v1\/?)?$/, ''), secret.trim(), { auth: { persistSession: false, autoRefreshToken: false } })
}

// What any visitor may see.
export async function storefront() {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env
  const response = await fetch(`${url.trim().replace(/\/(rest\/v1\/?)?$/, '')}/rest/v1/rpc/storefront`, { headers: { apikey: key.trim() }, signal: AbortSignal.timeout(5000) })
  if (!response.ok) throw new Error(`Storefront answered ${response.status}`)
  return response.json()
}

export const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
