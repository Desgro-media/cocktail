# Cocktail Custom Prints

Custom printed T-shirts, shirts, hoodies and caps — Trivandrum, shipping all over India.
Instagram: https://www.instagram.com/cocktail_custom_/

React 19 + Vite + Tailwind. Run with `npm install && npm run dev`.

## Editing content
- **Products, prices, sizes, FAQs:** `src/data/products.js` (prices are placeholders — update them).
- **Product photos:** put files in `public/products/` named `<slug>-1.jpg`, `<slug>-2.jpg`
  (e.g. `kids-ayyappa-shirt-1.jpg`). Until a photo exists a branded placeholder is shown.
- **Instagram reels on the homepage:** `src/components/InstagramReels.jsx` (list of reel IDs).
- **WhatsApp / Instagram links, brand text:** `BRAND` in `src/data/products.js`.

## Online payments (Cashfree)
- Frontend: `src/services/payments.js` (Cashfree Checkout popup). Backend: Vercel functions in `api/payments/`
  (`create` prices the order on the server, `verify` confirms payment with Cashfree, `webhook` receives payment events).
- Orders are saved in Neon Postgres (`orders` table, created automatically).
- Courier charge and countries: `SHIPPING` and `STORE.shipTo` in `src/config/store.js`.
- Set `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV` (`sandbox` or `production`) and `DATABASE_URL` in Vercel (see `.env.example`).
- The webhook URL is sent with each order automatically; nothing to configure in the Cashfree dashboard.
- `npm run dev` does not run the `api/` functions; use `vercel dev` to test payments locally.
