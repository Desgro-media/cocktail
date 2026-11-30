// POST /api/payments/create
// Prices the order on the server and creates a Razorpay order. Returns what the browser needs to open Razorpay Checkout.
import { priceOrder, json } from '../_lib/order.js';
import { BRAND } from '../../src/data/products.js';
import { saveNewOrder } from '../_lib/db.js';

export async function POST(request) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return json({ error: 'Online payment is not set up yet. Please order on WhatsApp.' }, 503);

  let order, body;
  try {
    body = await request.json();
    order = priceOrder(body);
  } catch (e) {
    return json({ error: e instanceof SyntaxError ? 'Bad request.' : e.message }, 400);
  }

  if (order.total * 100 < 100) return json({ error: 'Order amount is too small.' }, 400); // Razorpay minimum is 100 paise

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(order.total * 100), // paise
      currency: order.currency,
      receipt: `web_${Date.now()}`,
      notes: order.razorpayNotes,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(res.status === 401 ? 'Razorpay rejected the API keys (check RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)' : 'Razorpay order create failed', res.status, data?.error);
    return json({ error: 'Could not start the payment. Please try again or order on WhatsApp.' }, 502);
  }

  try {
    await saveNewOrder({ razorpayOrderId: data.id, amountPaise: data.amount, currency: data.currency, order, body });
  } catch (e) {
    // Don't block the customer; the order is still in the Razorpay dashboard and the webhook logs.
    console.error('Could not save order to database', data.id, e.message);
  }

  return json({ keyId, orderId: data.id, amount: data.amount, currency: data.currency, name: BRAND.name });
}
