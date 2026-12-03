# Cocktail Custom Prints

Custom printed T-shirts, shirts, hoodies and caps — Trivandrum, shipping all over India.
Instagram: https://www.instagram.com/cocktail_custom_/

React 19 + Vite + Tailwind. Run with `npm install && npm run dev`.

## Admin panel (`/admin`)
- Sign in at `https://<your-site>/admin` with the password in the `ADMIN_PASSWORD` environment variable
  (set it in Vercel → Settings → Environment Variables, at least 8 characters, then redeploy).
- **Products:** add, edit, hide, mark out of stock, delete and reorder products; upload photos (resized in the
  browser and stored in Neon). Changes show in the shop within about a minute. Checkout prices come from here.
- **Orders:** every paid order (plus unpaid and failed checkouts), searchable, with a status for each one
  (New → Processing → Shipped → Delivered / Cancelled), tracking number and private notes.
- **Categories:** add, rename, reorder and delete product types, "who it's for" sections (with sub-sections,
  e.g. Kids → Kids Boys) and collections (with a homepage banner). The first collection that has products is
  featured on the homepage. Deleting one that products use asks where to move them.
- **Dashboard:** sales today / this month / all time, last 14 days, best sellers, orders still to ship.
- The first time the site connects to the database, the products in `src/data/products.js` are copied in.
  The same happens for product types, sections and collections. After that, edit them in the admin panel;
  the file is only a fallback when the database is unreachable.

## Editing content
- **Products, prices, photos:** in the admin panel (see above).
- **Product types, sections, collections:** in the admin panel (Categories).
- **FAQs, brand details:** `src/data/products.js`.
- **Instagram reels on the homepage:** `src/components/InstagramReels.jsx` (list of reel IDs).
- **WhatsApp / Instagram links, brand text:** `BRAND` in `src/data/products.js`.

## Online payments (Cashfree)
- Frontend: `src/services/payments.js` (Cashfree Checkout popup). Backend: Vercel functions in `api/payments/`
  (`create` prices the order on the server, `verify` confirms payment with Cashfree, `webhook` receives payment events).
- Orders are saved in Neon Postgres (`orders` table, created automatically).
- Courier charge and countries: `SHIPPING` and `STORE.shipTo` in `src/config/store.js`.
- Set `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV` (`sandbox` or `production`) and `DATABASE_URL` in Vercel (see `.env.example`).
- The webhook URL is sent with each order automatically; nothing to configure in the Cashfree dashboard.
- `npm run dev` does not run the `api/` functions; use `vercel dev` to test payments and the admin panel locally.
