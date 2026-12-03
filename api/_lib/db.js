// Neon Postgres. DATABASE_URL is set in Vercel by the Neon integration (and in .env for local testing).
// The orders table is created (and migrated) automatically the first time it is needed.
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL;
export const sql = url ? neon(url) : null;

let ready;
const ensureSchema = () =>
  (ready ??= (async () => {
    // Migration from the first (Razorpay-only) version of this table.
    await sql`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'razorpay_order_id') THEN
          ALTER TABLE orders RENAME COLUMN razorpay_order_id TO gateway_order_id;
          ALTER TABLE orders RENAME COLUMN razorpay_payment_id TO gateway_payment_id;
          ALTER TABLE orders ADD COLUMN IF NOT EXISTS gateway TEXT NOT NULL DEFAULT 'razorpay';
        END IF;
      END $$`;
    await sql`
      CREATE TABLE IF NOT EXISTS orders (
        id                 BIGSERIAL PRIMARY KEY,
        gateway            TEXT NOT NULL,                    -- cashfree | razorpay
        gateway_order_id   TEXT UNIQUE NOT NULL,
        gateway_payment_id TEXT UNIQUE,
        status             TEXT NOT NULL DEFAULT 'created',  -- created | paid | failed
        amount_paise       INTEGER NOT NULL,
        currency           TEXT NOT NULL,
        subtotal           INTEGER NOT NULL,
        shipping           INTEGER NOT NULL,
        items              JSONB NOT NULL,
        customer           JSONB NOT NULL,
        shipping_address   JSONB NOT NULL,
        notes              TEXT,
        failure_reason     TEXT,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
        paid_at            TIMESTAMPTZ
      )`;
  })().catch((e) => { ready = undefined; throw e; }));

export async function saveNewOrder({ gateway, orderId, amountPaise, currency, order, body }) {
  if (!sql) return;
  await ensureSchema();
  await sql`
    INSERT INTO orders (gateway, gateway_order_id, amount_paise, currency, subtotal, shipping, items, customer, shipping_address, notes)
    VALUES (${gateway}, ${orderId}, ${amountPaise}, ${currency}, ${order.subtotal}, ${order.shipping},
            ${JSON.stringify(order.lines)}, ${JSON.stringify(body.customer)}, ${JSON.stringify(body.shippingAddress)}, ${String(body.notes || '').slice(0, 2000)})
    ON CONFLICT (gateway_order_id) DO NOTHING`;
}

// Idempotent: the gateway may send the same event more than once, and both verify + webhook call this.
export async function markPaid(orderId, paymentId) {
  if (!sql) return;
  await ensureSchema();
  await sql`
    UPDATE orders SET status = 'paid', gateway_payment_id = ${String(paymentId)}, paid_at = now(), failure_reason = NULL
    WHERE gateway_order_id = ${orderId} AND status <> 'paid'`;
}

export async function markFailed(orderId, reason) {
  if (!sql) return;
  await ensureSchema();
  await sql`
    UPDATE orders SET status = 'failed', failure_reason = ${String(reason || '').slice(0, 500)}
    WHERE gateway_order_id = ${orderId} AND status <> 'paid'`;
}
