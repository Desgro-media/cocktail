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

## Online payments (Razorpay, international + India)
- Frontend: `src/services/payments.js` (Razorpay Checkout). Backend: Vercel functions in `api/payments/`
  (`create` prices the order on the server, `verify` checks the payment signature, `webhook` receives paid orders).
- Shipping charges and countries: `SHIPPING` and `STORE.shipTo` in `src/config/store.js` (shipping values are placeholders).
- Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in Vercel → Settings → Environment Variables (see `.env.example`).
- Razorpay webhook URL: `https://<your-domain>/api/payments/webhook`, event `payment.captured`.
- `npm run dev` does not run the `api/` functions; use `vercel dev` to test payments locally.
