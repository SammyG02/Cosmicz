import { ethiopianPhone, REFERENCE } from '../src/shop.js'
import { database, reply } from './_server.js'

export async function POST(request) {
  const body = await request.json().catch(() => null)
  const reference = String(body?.reference ?? '').trim().toUpperCase()
  const phone = ethiopianPhone(body?.phone)
  if (!REFERENCE.test(reference) || !phone) return reply(400, { error: 'invalid' })
  const supabase = database()
  if (!supabase) return reply(503, { error: 'not-configured' })
  const { data, error } = await supabase.rpc('track_order', { p_reference: reference, p_phone: phone }).abortSignal(AbortSignal.timeout(8000))
  if (error) {
    console.error('Order lookup failed', error.code ?? '', error.message)
    return reply(502, { error: 'unavailable' })
  }
  return data ? reply(200, data) : reply(404, { error: 'not-found' })
}
