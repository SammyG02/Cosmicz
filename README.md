# Cosmicz

A responsive React shop for cosmetics and health care products.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # production files in dist/
npm test         # runs the real database script and server code
```

- Products, options, stock, orders, categories, delivery prices, contact details and
  policies are managed at `/admin`. Empty details are not shown in the shop.
- Shop name, address, currency and payment methods are in `src/shop.js`. The address
  is also in `index.html` and `public/robots.txt`.
- Colours and layout are in `src/styles.css`.

## Sample products

```
npm run samples          # adds sample products to the live shop
npm run samples:remove   # removes all of them, and their photos
```

Real products are never touched: only the ones listed in `scripts/samples.js` are
removed. Both commands use the keys in `.env`. Orders placed for samples stay in the
order list.

## Connecting Supabase

The shop cannot load products until this is done.

1. Create a project at https://supabase.com.
2. Open SQL Editor, paste all of `supabase/setup.sql` and press Run.
3. Open Authentication > Users > Add user. Enter the shop owner's email and a
   strong password, and tick "Auto Confirm User".
4. In SQL Editor, run this with the same email. It should report one row:

   ```sql
   insert into public.admins select id from auth.users where email = 'owner@example.com' returning user_id;
   ```

5. In Authentication > Sign In / Providers, turn off "Allow new users to sign up".
   Customers do not need accounts.
6. In Vercel, open Settings > Environment Variables and add:
   - `VITE_SUPABASE_URL`: the project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: the publishable key
   - `SUPABASE_SECRET_KEY`: the secret key. It bypasses every access rule, so keep it
     out of the code and never give it a `VITE_` prefix.
7. Redeploy. The owner logs in at `/admin`.

To use the database with `npm run dev`, copy the two `VITE_` lines of `.env.example`
into `.env.local`. This is the live data. `npm run dev` does not run the code in `api/`,
so ordering and order tracking only work on Vercel.

When `supabase/setup.sql` changes, run it again before deploying. It keeps all data.

## Order alerts on Telegram

Orders are always saved in `/admin`. To also get a message for each one, add these
in Vercel and redeploy:

- `TELEGRAM_BOT_TOKEN`: create a bot with @BotFather in Telegram.
- `TELEGRAM_CHAT_ID`: the chat that should receive orders. Send your bot a message,
  then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id`.
  For several people, separate their numbers with commas: `111,222`.

## Good to know

- Only cash on delivery works. Telebirr, CBE Birr and card are shown as coming soon
  (`payments` in `src/shop.js`). Each needs a merchant account, and a server check with
  the provider before an order may be marked as paid.
- An order counts as paid once it is marked delivered.
- One phone number can have 5 new orders waiting per day, and one internet address can
  place 30 orders an hour (`place_order` in `supabase/setup.sql`).
- There are no customer accounts. Customers look up an order with its number and their
  phone number at `/track`.
- The shop loads all products at once, which is fine for several hundred.
