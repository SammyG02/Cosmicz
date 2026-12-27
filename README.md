# Cosmicz

A responsive React shop for cosmetics and health care products.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # production files in dist/
```

- Change the shop name, currency, products and prices in `src/shop.js`.
- Put product photos in `public/images` (4:5, white background works best).
- Colours and layout are in `src/styles.css`.

## Receiving orders

`api/order.js` runs on Vercel and sends each order to the shop owner on Telegram.
It needs two environment variables in Vercel (Settings > Environment Variables),
followed by a redeploy:

- `TELEGRAM_BOT_TOKEN`: create a bot with @BotFather in Telegram.
- `TELEGRAM_CHAT_ID`: the chat that should receive orders. Send your bot a message,
  then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id`.

Keep the token out of the code. Until both are set, checkout tells customers that
the order was not placed. `npm run dev` does not run this function.

## Not done yet

- Only cash on delivery works. Telebirr, CBE Birr and card are shown as coming soon
  (`payments` in `src/shop.js`).
- Products, prices and photos are samples. Some sample photos show other
  companies' brands and must be replaced before the shop opens.
