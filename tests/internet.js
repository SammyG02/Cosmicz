// Stands in for Supabase's web address and for Telegram, on top of a test database.
const operators = { eq: '=', ilike: 'ilike' }

export function connect(s) {
  const messages = [] // sent and edited messages
  const calls = [] // everything asked of Telegram
  const files = []
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(String(input.url ?? input))
    if (url.host === 'api.telegram.org') {
      if (url.pathname.startsWith('/file/')) return new Response(new Uint8Array([255, 216, 255]))
      const method = url.pathname.split('/').at(-1)
      const body = JSON.parse(options.body)
      calls.push({ method, ...body })
      if (method === 'getFile') return Response.json({ ok: true, result: { file_path: `photos/${body.file_id}.jpg` } })
      if (/Message/.test(method)) messages.push(body)
      return Response.json({ ok: true, result: {} }, { status: s.telegram ?? 200 })
    }
    if (url.pathname === '/index.html') return new Response('<head><!--meta--><title>Cosmicz</title><!--/meta--></head>')
    if (url.pathname.startsWith('/storage/v1/object/')) { files.push(url.pathname); return Response.json({ Key: 'x' }) }
    const key = new Headers(options.headers).get('apikey')
    const run = key === process.env.SUPABASE_SECRET_KEY ? s.server : s.visitor
    try {
      return await rest(run, url, options)
    } catch (error) { return Response.json({ code: error.code ?? 'P0001', message: error.message }, { status: 400 }) }
  }
  return { messages, calls, files }
}

async function rest(run, url, options) {
  const target = url.pathname.replace('/rest/v1/', '')
  const body = options.body ? JSON.parse(options.body) : {}
  const names = Object.keys(body)
  if (target.startsWith('rpc/')) {
    const [row] = await run(`select ${target.slice(4)}(${names.map((n, i) => `${n} => $${i + 1}`)}) as r`, names.map((n) => body[n]))
    return Response.json(row.r === '' ? null : row.r)
  }
  const values = []
  const where = []
  let end = ''
  for (const [name, value] of url.searchParams) {
    if (['select', 'columns'].includes(name)) continue
    if (name === 'order') { end = ` order by ${value.split(',').map((o) => o.replace('.', ' '))}${end}`; continue }
    if (name === 'limit' || name === 'offset') { end += ` ${name} ${Number(value)}`; continue }
    const [, operator, rest] = value.match(/^(\w+)\.(.*)$/s)
    if (operator === 'in') { values.push(rest.slice(1, -1).split(',').map((v) => v.replace(/^"|"$/g, ''))); where.push(`${name}::text = any($${values.length})`) }
    else { values.push(rest); where.push(`${name}::text ${operators[operator]} $${values.length}`) }
  }
  const filter = where.length ? ` where ${where.join(' and ')}` : ''
  const method = options.method ?? 'GET'
  const full = new Headers(options.headers).get('prefer') ?? ''
  const back = full.includes('return=representation') ? ' returning *' : ''
  if (method === 'GET') {
    const [{ count }] = await run(`select count(*)::int as count from ${target}${filter}`, values)
    return Response.json(await run(`select * from ${target}${filter}${end}`, values), { headers: { 'content-range': `0-0/${count}` } })
  }
  if (method === 'PATCH') return Response.json(await run(`update ${target} set ${names.map((n, i) => `${n} = $${values.length + i + 1}`)}${filter}${back}`, [...values, ...names.map((n) => body[n])]))
  if (method === 'POST') return Response.json(await run(`insert into ${target} (${names}) values (${names.map((_, i) => `$${i + 1}`)})${back}`, names.map((n) => body[n])), { status: 201 })
  throw new Error(`Unexpected ${method}`)
}
