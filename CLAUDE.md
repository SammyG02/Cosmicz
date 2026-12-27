# Cosmicz

React 19 + Vite + React Router shop for cosmetics and health care. See README.md for commands and what is unfinished.

- Chosen design: "A. Clear". White, one large photo, plain type (Instrument Sans), quiet grey product tiles.
- The owner wants it modern and simple. No illustrations, cartoons, loud colours or decorative animation.
- Shop details and products live in `src/shop.js`. Prices are integers in the smallest currency unit.
- Sold in Ethiopia, in birr. Only cash on delivery is active; other payments show as coming soon.
- Checkout may only confirm an order after `api/order.js` reports that Telegram accepted it.
- Hosting: GitHub (SammyG02/Cosmicz) and Vercel.
