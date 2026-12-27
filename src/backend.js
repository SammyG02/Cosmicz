// Both values are public by design. The rules in supabase/setup.sql protect the data.
export const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/(rest\/v1\/?)?$/, '')
export const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()
export const connected = Boolean(url && key)
