// POST /api/payments/create
// Prices the order on the server and creates a Cashfree order. Returns the payment session the browser
// needs to open Cashfree Checkout.
import { priceOrder, json } from '../_lib/order.js';
import { cashfree, cashfreeMode, isConfigured, normalisePhone, describeKeys } from '../_lib/cashfree.js';
import { saveNewOrder } from '../_lib/db.js';
import { listProducts } from '../_lib/products.js';

export async function POST(request) {
  if (!isConfigured()) return json({ error: 'Online payment is not set up yet. Please order on WhatsApp.' }, 503);

  let order, body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  let products;
  try {
    products = await listProducts();
  } catch (e) {
    console.error('Could not load products', e.message);
    return json({ error: 'Could not start the payment. Please try again or order on WhatsApp.' }, 503);
  }
  try {
    order = priceOrder(body, products);
  } catch (e) {
    return json({ error: e instanceof SyntaxError ? 'Bad request.' : e.message }, 400);
  }
  if (order.total < 1) return json({ error: 'Order amount is too small.' }, 400);

  const phone = normalisePhone(body.customer.phone);
  if (!phone) return json({ error: 'Please enter a valid phone number.' }, 400);

  const origin = new URL(request.url).origin;
  const orderId = `CC_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const https = origin.startsWith('https://');

  const { ok, status, data } = await cashfree('/orders', {
    method: 'POST',
    body: {
      order_id: orderId,
      order_amount: order.total,
      order_currency: order.currency,
      customer_details: {
        customer_id: `cust_${phone.replace(/\D/g, '')}`,
        customer_name: String(body.customer.name).slice(0, 100),
        customer_email: String(body.customer.email).slice(0, 100),
        customer_phone: phone,
      },
      order_meta: {
        // If a payment method has to leave the page (some banks do), the customer comes back here.
        return_url: `${origin}/checkout?order_id={order_id}`,
        ...(https ? { notify_url: `${origin}/api/payments/webhook` } : {}),
      },
      order_note: order.lines.map((l) => `${l.qty}x ${l.name} (${l.size})`).join('; ').slice(0, 200),
      order_tags: order.tags,
    },
  });
  if (!ok) {
    console.error(status === 401 ? 'Cashfree rejected the API keys (check CASHFREE_APP_ID / CASHFREE_SECRET_KEY / CASHFREE_ENV)' : 'Cashfree order create failed', status, data?.message || data, '|', describeKeys());
    return json({ error: 'Could not start the payment. Please try again or order on WhatsApp.' }, 502);
  }

  try {
    await saveNewOrder({ gateway: 'cashfree', orderId, amountPaise: Math.round(order.total * 100), currency: order.currency, order, body });
  } catch (e) {
    // Don't block the customer; the order is still in the Cashfree dashboard and the webhook logs.
    console.error('Could not save order to database', orderId, e.message);
  }

  return json({ orderId, paymentSessionId: data.payment_session_id, mode: cashfreeMode() });
}
