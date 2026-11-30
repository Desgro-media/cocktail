// POST /api/payments/verify
// Checks the signature Razorpay Checkout returns to the browser, so the "thank you" screen is only shown
// for a genuine payment. The webhook (webhook.js) is still the source of truth for fulfilling orders.
import crypto from 'node:crypto';
import { json } from '../_lib/order.js';
import { markPaid } from '../_lib/db.js';

export async function POST(request) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return json({ error: 'Not configured' }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body || {};
  if (!orderId || !paymentId || typeof signature !== 'string') return json({ error: 'Bad request.' }, 400);

  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  const ok = expected.length === signature.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  if (!ok) return json({ error: 'Payment could not be verified.' }, 400);
  try { await markPaid(orderId, paymentId); } catch (e) { console.error('DB markPaid failed', orderId, e.message); } // webhook will retry
  return json({ ok: true, paymentId });
}
