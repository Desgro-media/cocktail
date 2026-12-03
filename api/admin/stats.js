// GET /api/admin/stats   numbers for the admin dashboard (paid orders only, days in Indian time).
import { json } from '../_lib/order.js';
import { adminOnly, needDb } from '../_lib/admin.js';

export const GET = adminOnly(async () => {
  const sql = await needDb();
  const [totals] = await sql`
    WITH b AS (
      SELECT date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'   AS day_start,
             date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata' AS month_start
    )
    SELECT
      count(*)::int                                                              AS orders,
      COALESCE(sum(amount_paise), 0)::bigint                                     AS revenue_paise,
      count(*) FILTER (WHERE paid_at >= (SELECT day_start FROM b))::int                        AS today,
      COALESCE(sum(amount_paise) FILTER (WHERE paid_at >= (SELECT day_start FROM b)), 0)::bigint   AS today_paise,
      count(*) FILTER (WHERE paid_at >= (SELECT month_start FROM b))::int                      AS month,
      COALESCE(sum(amount_paise) FILTER (WHERE paid_at >= (SELECT month_start FROM b)), 0)::bigint AS month_paise,
      count(*) FILTER (WHERE fulfillment IN ('new', 'processing'))::int          AS to_ship
    FROM orders WHERE status = 'paid'`;
  const daily = await sql`
    SELECT to_char(d, 'YYYY-MM-DD') AS day, count(o.id)::int AS orders, COALESCE(sum(o.amount_paise), 0)::bigint AS paise
    FROM generate_series(date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') - interval '13 days',
                         date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata'), interval '1 day') AS d
    LEFT JOIN orders o ON o.status = 'paid' AND date_trunc('day', o.paid_at AT TIME ZONE 'Asia/Kolkata') = d
    GROUP BY d ORDER BY d`;
  const top = await sql`
    SELECT item->>'name' AS name, sum((item->>'qty')::int)::int AS qty
    FROM orders, jsonb_array_elements(items) AS item
    WHERE status = 'paid' GROUP BY 1 ORDER BY 2 DESC LIMIT 5`;
  const [catalogue] = await sql`
    SELECT count(*)::int AS products, count(*) FILTER (WHERE visible)::int AS visible,
           count(*) FILTER (WHERE NOT in_stock)::int AS out_of_stock FROM products`;
  const [pending] = await sql`SELECT count(*)::int AS n FROM orders WHERE status = 'created' AND created_at > now() - interval '7 days'`;

  const rupees = (p) => Number(p) / 100;
  return json({
    orders: totals.orders,
    revenue: rupees(totals.revenue_paise),
    today: { orders: totals.today, revenue: rupees(totals.today_paise) },
    month: { orders: totals.month, revenue: rupees(totals.month_paise) },
    toShip: totals.to_ship,
    abandoned7d: pending.n,
    daily: daily.map((d) => ({ day: d.day, orders: d.orders, revenue: rupees(d.paise) })),
    topProducts: top,
    catalogue,
  });
});
