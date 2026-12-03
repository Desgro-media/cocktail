import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { api } from './api';
import { Banner, Button, FulfillmentPill, inr, dateTime, Spinner } from './ui';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.stats().then(setStats).catch((e) => setError(e.message));
    api.orders({ payment: 'paid' }).then((d) => setRecent(d.orders.slice(0, 8))).catch((e) => setError(e.message));
  }, []);

  if (error) return <Banner>{error}</Banner>;
  if (!stats) return <Spinner />;

  const maxDay = Math.max(1, ...stats.daily.map((d) => d.revenue));

  return (
    <div className="max-w-[1200px] space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl md:text-4xl text-ink">Dashboard</h1>
          <p className="text-muted text-[14px] mt-1">Paid orders only. Days are in Indian time.</p>
        </div>
        <Link to="/admin/products/new"><Button variant="brand"><Plus className="w-4 h-4" />Add product</Button></Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Today" value={inr(stats.today.revenue)} sub={`${stats.today.orders} order${stats.today.orders === 1 ? '' : 's'}`} />
        <Stat label="This month" value={inr(stats.month.revenue)} sub={`${stats.month.orders} orders`} />
        <Stat label="All time" value={inr(stats.revenue)} sub={`${stats.orders} orders`} />
        <Stat
          label="To ship"
          value={stats.toShip}
          sub="New + processing"
          highlight={stats.toShip > 0}
          to="/admin/orders?fulfillment=new"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-3">
        <section className="lg:col-span-2 bg-white border border-line rounded-xl p-5">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-muted mb-4">Sales, last 14 days</h2>
          <div className="flex items-end gap-1.5 h-40" role="img" aria-label="Daily sales for the last 14 days">
            {stats.daily.map((d) => (
              <div key={d.day} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                <div
                  className={`w-full rounded-t ${d.revenue ? 'bg-ink group-hover:bg-brand' : 'bg-line'} transition-colors`}
                  style={{ height: `${Math.max(2, (d.revenue / maxDay) * 100)}%` }}
                />
                <span className="absolute -top-7 hidden group-hover:block bg-ink text-white text-[11px] px-2 py-0.5 rounded whitespace-nowrap z-10">
                  {inr(d.revenue)} · {d.orders}
                </span>
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[11px] text-muted mt-2">
            <span>{shortDay(stats.daily[0]?.day)}</span>
            <span>Today</span>
          </div>
        </section>

        <section className="bg-white border border-line rounded-xl p-5">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-muted mb-4">Best sellers</h2>
          {stats.topProducts.length ? (
            <ol className="space-y-2.5">
              {stats.topProducts.map((p, i) => (
                <li key={p.name} className="flex items-baseline gap-3 text-[14px]">
                  <span className="text-muted w-4">{i + 1}</span>
                  <span className="flex-1 font-semibold text-ink truncate">{p.name}</span>
                  <span className="text-muted">{p.qty} sold</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[14px] text-muted">No sales yet.</p>
          )}
          <div className="border-t border-line mt-5 pt-4 text-[13px] text-muted space-y-1">
            <p><b className="text-ink">{stats.catalogue.visible}</b> of {stats.catalogue.products} products shown in the shop</p>
            {stats.catalogue.out_of_stock > 0 && <p><b className="text-ink">{stats.catalogue.out_of_stock}</b> out of stock</p>}
            {stats.abandoned7d > 0 && <p><b className="text-ink">{stats.abandoned7d}</b> checkouts not paid (last 7 days)</p>}
          </div>
        </section>
      </div>

      <section className="bg-white border border-line rounded-xl">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-muted">Latest orders</h2>
          <Link to="/admin/orders" className="text-[13px] font-bold inline-flex items-center gap-1 hover:underline decoration-brand decoration-2 underline-offset-4">
            All orders <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {!recent ? (
          <Spinner />
        ) : recent.length ? (
          <ul className="divide-y divide-line">
            {recent.map((o) => (
              <li key={o.id}>
                <Link to={`/admin/orders?open=${o.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-mist text-[14px]">
                  <span className="font-bold text-ink w-12">#{o.id}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-ink truncate">{o.customer?.name}</span>
                    <span className="block text-[12px] text-muted truncate">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</span>
                  </span>
                  <span className="hidden sm:block text-[12px] text-muted">{dateTime(o.paidAt || o.createdAt)}</span>
                  <FulfillmentPill value={o.fulfillment} />
                  <span className="font-bold text-ink w-20 text-right">{inr(o.amount)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 pb-5 text-[14px] text-muted">No paid orders yet. They appear here as soon as a customer pays.</p>
        )}
      </section>
    </div>
  );
}

const shortDay = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');

function Stat({ label, value, sub, highlight, to }) {
  const body = (
    <div className={`h-full border rounded-xl p-4 sm:p-5 ${highlight ? 'bg-brand border-brand' : 'bg-white border-line'}`}>
      <p className={`text-[12px] font-bold uppercase tracking-wider ${highlight ? 'text-ink' : 'text-muted'}`}>{label}</p>
      <p className="font-display text-2xl sm:text-3xl text-ink mt-2 break-words">{value}</p>
      <p className={`text-[13px] mt-1 ${highlight ? 'text-ink' : 'text-muted'}`}>{sub}</p>
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}
