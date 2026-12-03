// /api/admin/orders
//   GET   ?payment=paid|pending|failed|all &fulfillment=new|processing|shipped|delivered|cancelled|all &q=<search> &page=<n>
//   PATCH ?id=<id>   body: { fulfillment?, tracking?, adminNote? }
import { json } from '../_lib/order.js';
import { adminOnly, needDb, userError } from '../_lib/admin.js';

const FULFILLMENT = ['new', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT = { paid: 'paid', pending: 'created', failed: 'failed' };
const PAGE_SIZE = 30;

const fromRow = (r) => ({
  id: Number(r.id),
  orderId: r.gateway_order_id,
  paymentId: r.gateway_payment_id,
  gateway: r.gateway,
  payment: r.status === 'created' ? 'pending' : r.status,
  fulfillment: r.fulfillment,
  amount: r.amount_paise / 100,
  currency: r.currency,
  subtotal: r.subtotal,
  shipping: r.shipping,
  items: r.items,
  customer: r.customer,
  address: r.shipping_address,
  notes: r.notes,
  failureReason: r.failure_reason,
  tracking: r.tracking,
  adminNote: r.admin_note,
  createdAt: r.created_at,
  paidAt: r.paid_at,
  updatedAt: r.updated_at,
});

export const GET = adminOnly(async (request) => {
  const sql = await needDb();
  const qs = new URL(request.url).searchParams;
  const payment = qs.get('payment') || 'paid';
  const fulfillment = qs.get('fulfillment') || 'all';
  const q = (qs.get('q') || '').trim().slice(0, 100);
  const page = Math.max(1, Math.min(1000, parseInt(qs.get('page'), 10) || 1));

  const where = [];
  const params = [];
  const p = (value) => { params.push(value); return `$${params.length}`; };
  if (payment !== 'all') {
    if (!PAYMENT[payment]) throw userError('Unknown payment filter.');
    where.push(`status = ${p(PAYMENT[payment])}`);
  }
  if (fulfillment !== 'all') {
    if (!FULFILLMENT.includes(fulfillment)) throw userError('Unknown status filter.');
    where.push(`fulfillment = ${p(fulfillment)}`);
  }
  if (q) {
    // Name, phone, email, address, product, gateway order id, or our order number ("12" / "#12").
    const like = p(`%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`);
    const num = p(q.replace(/^#/, ''));
    where.push(`(gateway_order_id ILIKE ${like} OR customer::text ILIKE ${like} OR shipping_address::text ILIKE ${like}
                 OR items::text ILIKE ${like} OR id::text = ${num})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const rows = await sql.query(
    `SELECT * FROM orders ${whereSql} ORDER BY COALESCE(paid_at, created_at) DESC, id DESC LIMIT ${PAGE_SIZE + 1} OFFSET ${(page - 1) * PAGE_SIZE}`,
    params
  );
  const counts = await sql`SELECT fulfillment, count(*)::int AS n FROM orders WHERE status = 'paid' GROUP BY fulfillment`;

  return json({
    orders: rows.slice(0, PAGE_SIZE).map(fromRow),
    page,
    hasMore: rows.length > PAGE_SIZE,
    paidCounts: Object.fromEntries(counts.map((c) => [c.fulfillment, c.n])),
  });
});

export const PATCH = adminOnly(async (request) => {
  const sql = await needDb();
  const id = new URL(request.url).searchParams.get('id');
  if (!id || !/^\d+$/.test(id)) throw userError('Missing order id.');
  let body;
  try { body = await request.json(); } catch { throw userError('Bad request.'); }

  const fulfillment = body.fulfillment ?? null;
  if (fulfillment !== null && !FULFILLMENT.includes(fulfillment)) throw userError('Unknown status.');
  // undefined = leave as is; '' = clear
  const tracking = body.tracking === undefined ? null : String(body.tracking).trim().slice(0, 300);
  const adminNote = body.adminNote === undefined ? null : String(body.adminNote).trim().slice(0, 2000);

  const [row] = await sql`
    UPDATE orders SET
      fulfillment = COALESCE(${fulfillment}::text, fulfillment),
      tracking    = CASE WHEN ${tracking}::text IS NULL THEN tracking ELSE NULLIF(${tracking}::text, '') END,
      admin_note  = CASE WHEN ${adminNote}::text IS NULL THEN admin_note ELSE NULLIF(${adminNote}::text, '') END,
      updated_at  = now()
    WHERE id = ${id}
    RETURNING *`;
  if (!row) throw userError('Order not found.', 404);
  return json({ order: fromRow(row) });
});
