// POST /api/payments/webhook
// Cashfree calls this server-to-server after a payment (the URL is sent as notify_url when the order is
// created, so nothing needs to be set up in the dashboard). The signature is checked with the secret key.
// Paid/failed status is saved to the orders table (Neon) and written to the Vercel logs
// (Vercel -> cocktail -> Logs, search "PAID ORDER"). Updates are idempotent; on a database error we return
// 500 so Cashfree retries.
import { json } from '../_lib/order.js';
import { isConfigured, verifyWebhookSignature } from '../_lib/cashfree.js';
import { markPaid, markFailed } from '../_lib/db.js';

export async function POST(request) {
  if (!isConfigured()) return json({ error: 'Not configured' }, 503);

  const raw = await request.text(); // must be the raw body for the signature check
  const ok = verifyWebhookSignature(raw, request.headers.get('x-webhook-timestamp'), request.headers.get('x-webhook-signature'));
  if (!ok) return json({ error: 'Invalid signature' }, 400);

  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: 'Bad request' }, 400); }
  const orderId = event.data?.order?.order_id;
  const payment = event.data?.payment;
  if (!orderId || !payment) return json({ ok: true }); // e.g. test pings

  try {
    if (payment.payment_status === 'SUCCESS') {
      console.log('PAID ORDER', JSON.stringify({ orderId, paymentId: payment.cf_payment_id, amount: payment.payment_amount, method: payment.payment_group, tags: event.data.order.order_tags }));
      await markPaid(orderId, payment.cf_payment_id);
    } else if (payment.payment_status === 'FAILED' || payment.payment_status === 'USER_DROPPED') {
      console.log('PAYMENT NOT COMPLETED', orderId, payment.payment_status, payment.payment_message);
      await markFailed(orderId, payment.payment_message || payment.payment_status);
    }
  } catch (e) {
    console.error('DB update failed', orderId, e.message);
    return json({ error: 'retry' }, 500);
  }
  return json({ ok: true });
}
