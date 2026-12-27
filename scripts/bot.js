// npm run bot    connects the Telegram bot to the live shop. Needed once, and again after
//                changing TELEGRAM_BOT_TOKEN or SUPABASE_SECRET_KEY.
import { botSecret, telegram } from '../api/_bot.js'
import { shop } from '../src/shop.js'

if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.SUPABASE_SECRET_KEY) {
  console.error('TELEGRAM_BOT_TOKEN and SUPABASE_SECRET_KEY must be set in .env.')
  process.exit(1)
}
await telegram('setWebhook', {
  url: `${shop.url}/api/telegram`, secret_token: botSecret(), allowed_updates: ['message', 'callback_query'],
  // One at a time, so quick taps are handled in order.
  max_connections: 1,
})
await telegram('setMyCommands', { commands: [{ command: 'menu', description: 'Show the buttons' }] })
const { username } = await telegram('getMe', {})
console.log(`@${username} is connected to ${shop.url}. Open it in Telegram and send /menu.`)
