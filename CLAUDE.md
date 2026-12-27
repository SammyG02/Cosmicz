# Cosmicz

React 19 + Vite + React Router shop for cosmetics and health care. See README.md for commands and what is unfinished.

- Chosen design: "A. Clear". White, one large photo, plain type (Instrument Sans), quiet grey product tiles.
- The owner wants it modern and simple. No illustrations, cartoons, loud colours or decorative animation.
- Shop settings live in `src/shop.js`. Products, stock and orders live in Supabase (`supabase/setup.sql`) and are managed at `/admin`. Prices are integers in the smallest currency unit.
- Sold in Ethiopia, in birr. Delivers only in Addis Ababa (`shop.city`), so checkout never asks for a city. Keep the checkout form short and in plain words. Only cash on delivery is active; other payments show as coming soon.
- Checkout may only confirm an order after `api/order.js` reports that Supabase saved it. Telegram is only an alert.
- No made-up policies, reviews, sales figures or products. Details the owner has not filled in stay hidden.
- The only exception is the owner's sample products (`npm run samples`, removed with `npm run samples:remove`). They must say they are samples.
- The Telegram bot (`api/_bot.js`) is an admin tool driven by buttons, not commands. Only chats in `TELEGRAM_CHAT_ID` may use it.
- `vercel.json` has a strict Content-Security-Policy: no inline scripts or styles, and no new outside services without updating it.
- Commit after each important change. Pushing to `main` deploys the live site, so ask first, and run `supabase/setup.sql` before deploying if it changed.
- Hosting: GitHub (SammyG02/Cosmicz) and Vercel.
