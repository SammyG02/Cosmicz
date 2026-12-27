# Cosmicz

A responsive React shop for cosmetics and health care products.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # production files in dist/
```

- Products, stock, photos and orders are managed at `/admin`.
- Shop name, currency, categories and payment methods are in `src/shop.js`.
- Colours and layout are in `src/styles.css`.

## Connecting Supabase

Until this is done the shop shows sample products and checkout takes no orders.

1. Create a project at https://supabase.com.
2. Open SQL Editor, paste all of `supabase/setup.sql` and press Run.
3. Open Authentication > Users > Add user. Enter the shop owner's email and a
   strong password, and tick "Auto Confirm User".
4. In SQL Editor, run this with the same email. It should report one row:

   ```sql
   insert into public.admins select id from auth.users where email = 'owner@example.com' returning user_id;
   ```

5. In Vercel, open Settings > Environment Variables and add:
   - `VITE_SUPABASE_URL`: the project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: the publishable key
   - `SUPABASE_SECRET_KEY`: the secret key. It bypasses every access rule, so keep it
     out of the code and never give it a `VITE_` prefix.
6. Redeploy. The owner logs in at `/admin`.

To use the database with `npm run dev`, copy the two `VITE_` lines of `.env.example`
into `.env.local`. This is the live data. `npm run dev` does not run `api/order.js`.

## Order alerts on Telegram

Orders are always saved in `/admin`. To also get a message for each one, add these
in Vercel and redeploy:

- `TELEGRAM_BOT_TOKEN`: create a bot with @BotFather in Telegram.
- `TELEGRAM_CHAT_ID`: the chat that should receive orders. Send your bot a message,
  then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id`.
  For several people, separate their numbers with commas: `111,222`.

## Not done yet

- Only cash on delivery works. Telebirr, CBE Birr and card are shown as coming soon
  (`payments` in `src/shop.js`).
- Nothing limits how many orders one person can place. Cancelling a fake order in
  `/admin` puts its items back in stock.
