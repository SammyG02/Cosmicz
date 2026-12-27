import { timingSafeEqual } from 'node:crypto'
import { botSecret, createBot } from './_bot.js'
import { database, reply } from './_server.js'

// Telegram sends every message and button press for the bot here.
export async function POST(request) {
  const db = database()
  if (!db || !process.env.TELEGRAM_BOT_TOKEN) return reply(503, { error: 'not-configured' })
  const given = Buffer.from(request.headers.get('x-telegram-bot-api-secret-token') ?? '')
  const secret = Buffer.from(botSecret())
  if (given.length !== secret.length || !timingSafeEqual(given, secret)) return reply(401, { error: 'not-allowed' })
  const update = await request.json().catch(() => null)
  if (!Number.isInteger(update?.update_id)) return reply(400, { error: 'invalid' })
  try {
    await createBot(db).handle(update)
  } catch (error) {
    console.error('Bot', error.message)
  }
  // Always accepted, or Telegram would keep sending the same message.
  return reply(200, { ok: true })
}
