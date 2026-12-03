// POST /api/payments/verify   body: { orderId }
// Asks Cashfree (server to server) whether the order has a successful payment, so the "thank you" screen
// is only shown for a genuine payment. The webhook is also a source of truth for paid orders.
import { json } from '../_lib/order.js';
import { isConfigured, findSuccessfulPayment } from '../_lib/cashfree.js';
import { markPaid } from '../_lib/db.js';

export async function POST(request) {
  if (!isConfigured()) return json({ error: 'Not configured' }, 503);

  let orderId;
  try { ({ orderId } = await request.json()); } catch { return json({ error: 'Bad request.' }, 400); }
  if (typeof orderId !== 'string' || !/^[A-Za-z0-9_-]{1,50}$/.test(orderId)) return json({ error: 'Bad request.' }, 400);

  const payment = await findSuccessfulPayment(orderId);
  if (!payment) return json({ paid: false });

  try { await markPaid(orderId, payment.cf_payment_id); } catch (e) { console.error('DB markPaid failed', orderId, e.message); }
  return json({ paid: true, paymentId: String(payment.cf_payment_id) });
}
