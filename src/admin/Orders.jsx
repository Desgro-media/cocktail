import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X, Phone, Mail, MessageCircle, Copy } from 'lucide-react';
import { api } from './api';
import { Banner, Button, Field, FULFILLMENT, FulfillmentPill, PaymentPill, chipClass, inputClass, inr, dateTime, Spinner } from './ui';

const PAYMENT_TABS = [
  { id: 'paid', name: 'Paid' },
  { id: 'pending', name: 'Not paid yet' },
  { id: 'failed', name: 'Failed' },
  { id: 'all', name: 'All' },
];

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const payment = params.get('payment') || 'paid';
  const fulfillment = params.get('fulfillment') || 'all';
  const q = params.get('q') || '';
  const openId = params.get('open');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(q);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const set = (next) => {
    const merged = { payment, fulfillment, q, open: openId, ...next };
    const out = {};
    if (merged.payment !== 'paid') out.payment = merged.payment;
    if (merged.fulfillment !== 'all') out.fulfillment = merged.fulfillment;
    if (merged.q) out.q = merged.q;
    if (merged.open) out.open = merged.open;
    setParams(out, { replace: true });
  };

  const load = useCallback(() => {
    setError('');
    api
      .orders({ payment, fulfillment, q, page })
      .then((d) => setData((prev) => (page > 1 && prev ? { ...d, orders: [...prev.orders, ...d.orders] } : d)))
      .catch((e) => setError(e.message));
  }, [payment, fulfillment, q, page]);

  useEffect(() => { setPage(1); }, [payment, fulfillment, q]);
  useEffect(() => { load(); }, [load]);

  // ?open=<id> (from the dashboard): find that order even if it isn't in the current list.
  useEffect(() => {
    if (!openId) return setSelected(null);
    if (selected?.id === Number(openId)) return;
    const inList = data?.orders.find((o) => o.id === Number(openId));
    if (inList) return setSelected(inList);
    api.orders({ payment: 'all', q: openId }).then((d) => setSelected(d.orders.find((o) => o.id === Number(openId)) || null)).catch(() => {});
  }, [openId, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSaved = (order) => {
    const before = selected;
    setSelected(order);
    setData((d) => {
      if (!d) return d;
      const paidCounts = { ...d.paidCounts };
      if (order.payment === 'paid' && before && before.fulfillment !== order.fulfillment) {
        paidCounts[before.fulfillment] = Math.max(0, (paidCounts[before.fulfillment] || 0) - 1);
        paidCounts[order.fulfillment] = (paidCounts[order.fulfillment] || 0) + 1;
      }
      return { ...d, paidCounts, orders: d.orders.map((o) => (o.id === order.id ? order : o)) };
    });
  };

  const counts = data?.paidCounts || {};
  const totalPaid = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="max-w-[1200px] space-y-5">
      <h1 className="font-display text-3xl md:text-4xl text-ink">Orders</h1>

      <div className="space-y-3">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Payment">
          {PAYMENT_TABS.map((t) => (
            <button key={t.id} onClick={() => set({ payment: t.id })} className={chipClass(payment === t.id)}>{t.name}</button>
          ))}
        </div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-line">
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Order status">
            <button onClick={() => set({ fulfillment: 'all' })} className={chipClass(fulfillment === 'all', true)}>
              All status{payment === 'paid' && totalPaid ? ` · ${totalPaid}` : ''}
            </button>
            {FULFILLMENT.map((f) => (
              <button key={f.id} onClick={() => set({ fulfillment: f.id })} className={chipClass(fulfillment === f.id, true)}>
                {f.name}{payment === 'paid' && counts[f.id] ? ` · ${counts[f.id]}` : ''}
              </button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); set({ q: search.trim() }); }} className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, phone, product, #order"
              aria-label="Search orders"
              className={`${inputClass} pl-9 py-2 rounded-full`}
            />
          </form>
        </div>
      </div>

      {error && <Banner onClose={() => setError('')}>{error}</Banner>}

      {!data ? (
        <Spinner />
      ) : data.orders.length ? (
        <div className="bg-white border border-line rounded-xl overflow-hidden">
          {/* Phone: cards */}
          <ul className="md:hidden divide-y divide-line">
            {data.orders.map((o) => (
              <li key={o.id}>
                <button onClick={() => set({ open: String(o.id) })} className={`w-full text-left p-3.5 active:bg-mist ${selected?.id === o.id ? 'bg-brand/10' : ''}`}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-bold text-ink">#{o.id} · {o.customer?.name}</span>
                    <span className="font-bold text-ink">{inr(o.amount)}</span>
                  </span>
                  <span className="block text-[12px] text-muted truncate mt-0.5">{o.items.map((i) => `${i.qty}× ${i.name} (${i.size})`).join(', ')}</span>
                  <span className="flex items-center justify-between gap-2 mt-1.5">
                    <span className="text-[12px] text-muted">{dateTime(o.paidAt || o.createdAt)} · {o.address?.city}</span>
                    {o.payment === 'paid' ? <FulfillmentPill value={o.fulfillment} /> : <PaymentPill value={o.payment} />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <table className="hidden md:table w-full text-[14px]">
            <thead className="bg-mist text-[11px] uppercase tracking-wider text-muted text-left">
              <tr>
                <th className="px-4 py-3 font-bold">Order</th>
                <th className="px-4 py-3 font-bold">Customer</th>
                <th className="px-4 py-3 font-bold hidden lg:table-cell">Items</th>
                <th className="px-4 py-3 font-bold hidden md:table-cell">Date</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.orders.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => set({ open: String(o.id) })}
                  className={`cursor-pointer hover:bg-mist ${selected?.id === o.id ? 'bg-brand/10' : ''}`}
                >
                  <td className="px-4 py-3 font-bold text-ink">
                    <button className="hover:underline" onClick={(e) => { e.stopPropagation(); set({ open: String(o.id) }); }}>#{o.id}</button>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-semibold text-ink">{o.customer?.name}</span>
                    <span className="block text-[12px] text-muted">{o.address?.city}{o.address?.country && o.address.country !== 'IN' ? `, ${o.address.country}` : ''}</span>
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell text-muted max-w-[280px] truncate">
                    {o.items.map((i) => `${i.qty}× ${i.name} (${i.size})`).join(', ')}
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-muted whitespace-nowrap">{dateTime(o.paidAt || o.createdAt)}</td>
                  <td className="px-4 py-3">
                    {o.payment === 'paid' ? <FulfillmentPill value={o.fulfillment} /> : <PaymentPill value={o.payment} />}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-ink whitespace-nowrap">{inr(o.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.hasMore && (
            <div className="p-4 text-center border-t border-line">
              <Button variant="outline" onClick={() => setPage((p) => p + 1)}>Load more</Button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-line rounded-xl py-16 text-center text-muted">
          {q ? `No orders match "${q}".` : 'No orders here yet.'}
        </div>
      )}

      {selected && <OrderPanel key={selected.id} order={selected} onClose={() => set({ open: '' })} onSaved={onSaved} />}
    </div>
  );
}

const whatsappLink = (phone) => {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.length === 10) d = `91${d}`;
  return d ? `https://wa.me/${d}` : null;
};

function OrderPanel({ order: o, onClose, onSaved }) {
  const [tracking, setTracking] = useState(o.tracking || '');
  const [note, setNote] = useState(o.adminNote || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async (changes) => {
    setBusy(true);
    setMsg(null);
    try {
      const { order } = await api.updateOrder(o.id, changes);
      onSaved(order);
      setMsg({ tone: 'ok', text: 'Saved.' });
    } catch (e) {
      setMsg({ tone: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const a = o.address || {};
  const addressText = [a.line1, a.line2, a.city, a.region, a.postal, a.country].filter(Boolean).join(', ');
  const wa = whatsappLink(o.customer?.phone);
  const dirty = tracking !== (o.tracking || '') || note !== (o.adminNote || '');

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Order #${o.id}`}>
      <button className="absolute inset-0 bg-ink/40" aria-label="Close" onClick={onClose} />
      <div className="relative w-full max-w-lg h-full bg-mist overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-white border-b border-line px-5 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="font-display text-2xl text-ink leading-none">Order #{o.id}</h2>
            <p className="text-[12px] text-muted mt-1">{dateTime(o.paidAt || o.createdAt)}</p>
          </div>
          <div className="flex items-center gap-2">
            <PaymentPill value={o.payment} />
            <button onClick={onClose} className="p-2 rounded-full hover:bg-mist" aria-label="Close"><X className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {msg && <Banner tone={msg.tone} onClose={() => setMsg(null)}>{msg.text}</Banner>}

          {o.payment === 'paid' ? (
            <Card title="Order status">
              <div className="flex flex-wrap gap-2">
                {FULFILLMENT.map((f) => (
                  <button
                    key={f.id}
                    disabled={busy}
                    onClick={() => f.id !== o.fulfillment && save({ fulfillment: f.id })}
                    aria-pressed={o.fulfillment === f.id}
                    className={chipClass(o.fulfillment === f.id, true)}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </Card>
          ) : (
            <Banner tone="info">
              {o.payment === 'pending'
                ? 'The customer started checkout but has not paid. Not a confirmed order — you may want to follow up with them.'
                : `Payment failed${o.failureReason ? `: ${o.failureReason}` : ''}.`}
            </Banner>
          )}

          <Card title="Items">
            <ul className="divide-y divide-line">
              {o.items.map((i, n) => (
                <li key={n} className="flex items-center gap-3 py-2.5">
                  {i.image ? (
                    <img src={i.image} alt="" className="w-12 h-14 object-cover rounded bg-mist shrink-0" />
                  ) : (
                    <span className="w-12 h-14 rounded bg-mist shrink-0" />
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-ink text-[14px]">{i.name}</span>
                    <span className="block text-[12px] text-muted">Size {i.size} · {i.qty} × {inr(i.price)}</span>
                  </span>
                  <span className="font-bold text-ink text-[14px]">{inr(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="border-t border-line mt-2 pt-3 text-[14px] space-y-1">
              <Row label="Subtotal" value={inr(o.subtotal)} />
              <Row label="Delivery" value={o.shipping ? inr(o.shipping) : 'Free / charged separately'} />
              <Row label="Paid" value={<b>{inr(o.amount)} {o.currency !== 'INR' ? o.currency : ''}</b>} />
            </dl>
          </Card>

          {o.notes && (
            <Card title="Customer's design notes">
              <p className="text-[14px] text-ink whitespace-pre-wrap">{o.notes}</p>
            </Card>
          )}

          <Card title="Customer">
            <p className="font-semibold text-ink">{o.customer?.name}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {o.customer?.phone && <a href={`tel:${o.customer.phone}`} className={chipClass(false, true)}><Phone className="w-3 h-3 inline mr-1" />{o.customer.phone}</a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" className={chipClass(false, true)}><MessageCircle className="w-3 h-3 inline mr-1" />WhatsApp</a>}
              {o.customer?.email && <a href={`mailto:${o.customer.email}`} className={chipClass(false, true)}><Mail className="w-3 h-3 inline mr-1" />{o.customer.email}</a>}
            </div>
            <div className="border-t border-line mt-4 pt-3">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-bold uppercase tracking-wider text-muted">Ship to</p>
                <button onClick={() => navigator.clipboard?.writeText(`${o.customer?.name}\n${addressText}\n${o.customer?.phone || ''}`)} className="text-[12px] font-bold inline-flex items-center gap-1 text-muted hover:text-ink">
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <p className="text-[14px] text-ink mt-1">{addressText}</p>
            </div>
          </Card>

          <Card title="Shipping & notes">
            <div className="space-y-3">
              <Field label="Courier / tracking number" hint="For your records (customers don't see this yet).">
                <input value={tracking} onChange={(e) => setTracking(e.target.value)} className={inputClass} placeholder="e.g. DTDC D12345678" />
              </Field>
              <Field label="Private note">
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={inputClass} placeholder="Only admins see this" />
              </Field>
              <Button disabled={busy || !dirty} onClick={() => save({ tracking, adminNote: note })}>{busy ? 'Saving…' : 'Save'}</Button>
            </div>
          </Card>

          <p className="text-[12px] text-muted break-all">
            {o.gateway} order {o.orderId}{o.paymentId ? ` · payment ${o.paymentId}` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}

const Card = ({ title, children }) => (
  <section className="bg-white border border-line rounded-xl p-4">
    <h3 className="text-[12px] font-bold uppercase tracking-wider text-muted mb-3">{title}</h3>
    {children}
  </section>
);
const Row = ({ label, value }) => (
  <div className="flex justify-between"><dt className="text-muted">{label}</dt><dd className="text-ink">{value}</dd></div>
);
