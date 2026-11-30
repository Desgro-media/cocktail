// Neon Postgres. DATABASE_URL is set in Vercel by the Neon integration (and in .env for local testing).
// The orders table is created automatically the first time it is needed.
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL;
export const sql = url ? neon(url) : null;

let ready;
const ensureSchema = () =>
  (ready ??= sql`
    CREATE TABLE IF NOT EXISTS orders (
      id                  BIGSERIAL PRIMARY KEY,
      razorpay_order_id   TEXT UNIQUE NOT NULL,
      razorpay_payment_id TEXT UNIQUE,
      status              TEXT NOT NULL DEFAULT 'created', -- created | paid | failed
      amount_paise        INTEGER NOT NULL,
      currency            TEXT NOT NULL,
      subtotal            INTEGER NOT NULL,
      shipping            INTEGER NOT NULL,
      items               JSONB NOT NULL,
      customer            JSONB NOT NULL,
      shipping_address    JSONB NOT NULL,
      notes               TEXT,
      failure_reason      TEXT,
      created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
      paid_at             TIMESTAMPTZ
    )`.catch((e) => { ready = undefined; throw e; }));

export async function saveNewOrder({ razorpayOrderId, amountPaise, currency, order, body }) {
  if (!sql) return;
  await ensureSchema();
  await sql`
    INSERT INTO orders (razorpay_order_id, amount_paise, currency, subtotal, shipping, items, customer, shipping_address, notes)
    VALUES (${razorpayOrderId}, ${amountPaise}, ${currency}, ${order.subtotal}, ${order.shipping},
            ${JSON.stringify(order.lines)}, ${JSON.stringify(body.customer)}, ${JSON.stringify(body.shippingAddress)}, ${String(body.notes || '').slice(0, 2000)})
    ON CONFLICT (razorpay_order_id) DO NOTHING`;
}

// Idempotent: Razorpay may send the same event more than once, and both verify + webhook call this.
export async function markPaid(razorpayOrderId, paymentId) {
  if (!sql) return;
  await ensureSchema();
  await sql`
    UPDATE orders SET status = 'paid', razorpay_payment_id = ${paymentId}, paid_at = now(), failure_reason = NULL
    WHERE razorpay_order_id = ${razorpayOrderId} AND status <> 'paid'`;
}

export async function markFailed(razorpayOrderId, reason) {
  if (!sql) return;
  await ensureSchema();
  await sql`
    UPDATE orders SET status = 'failed', failure_reason = ${String(reason || '').slice(0, 500)}
    WHERE razorpay_order_id = ${razorpayOrderId} AND status <> 'paid'`;
}
