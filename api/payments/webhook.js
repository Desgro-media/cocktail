// POST /api/payments/webhook
// Razorpay calls this server-to-server when a payment succeeds. Set it up in
// Razorpay Dashboard -> Account & Settings -> Webhooks, URL https://<your-domain>/api/payments/webhook,
// events: payment.captured (and payment.failed if you want), with RAZORPAY_WEBHOOK_SECRET as the secret.
//
// Paid/failed status is saved to the orders table (Neon) and also written to the Vercel logs
// (Vercel -> cocktail -> Logs, search "PAID ORDER"). Updates are idempotent, since Razorpay can
// deliver the same event more than once. If the database update fails we return 500 so Razorpay retries.
import crypto from 'node:crypto';
import { json } from '../_lib/order.js';
import { markPaid, markFailed } from '../_lib/db.js';

export async function POST(request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return json({ error: 'Not configured' }, 503);

  const raw = await request.text(); // must be the raw body for the signature check
  const signature = request.headers.get('x-razorpay-signature') || '';
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  if (expected.length !== signature.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
    return json({ error: 'Invalid signature' }, 400);
  }

  const event = JSON.parse(raw);
  const payment = event.payload?.payment?.entity;
  if (event.event === 'payment.captured' && payment) {
    console.log('PAID ORDER', JSON.stringify({
      eventId: request.headers.get('x-razorpay-event-id'),
      paymentId: payment.id,
      orderId: payment.order_id,
      amountINR: payment.amount / 100,
      method: payment.method,
      international: payment.international,
      notes: payment.notes,
    }));
    try { await markPaid(payment.order_id, payment.id); } catch (e) { console.error('DB markPaid failed', e.message); return json({ error: 'retry' }, 500); }
  } else if (event.event === 'payment.failed' && payment) {
    console.log('PAYMENT FAILED', payment.id, payment.order_id, payment.error_description);
    try { await markFailed(payment.order_id, payment.error_description); } catch (e) { console.error('DB markFailed failed', e.message); return json({ error: 'retry' }, 500); }
  }
  return json({ ok: true });
}
