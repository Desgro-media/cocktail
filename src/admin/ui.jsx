import React from 'react';

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const dateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })
    : '';

// Same pill style as the shop's filter chips.
export const chipClass = (active, small) =>
  `${small ? 'px-3.5 py-1.5 text-[11px]' : 'px-4 py-2 text-[12px]'} rounded-full font-bold uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 ${
    active ? 'bg-ink text-white border-ink' : 'bg-white text-ink border-line hover:border-ink'
  }`;

export const FULFILLMENT = [
  { id: 'new', name: 'New', tone: 'bg-brand text-ink' },
  { id: 'processing', name: 'Processing', tone: 'bg-blue-100 text-blue-900' },
  { id: 'shipped', name: 'Shipped', tone: 'bg-violet-100 text-violet-900' },
  { id: 'delivered', name: 'Delivered', tone: 'bg-green-100 text-green-900' },
  { id: 'cancelled', name: 'Cancelled', tone: 'bg-neutral-200 text-neutral-700' },
];
const PAYMENT_TONE = { paid: 'bg-green-100 text-green-900', pending: 'bg-amber-100 text-amber-900', failed: 'bg-red-100 text-red-900' };

export function Pill({ className = '', children }) {
  return <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${className}`}>{children}</span>;
}
export const FulfillmentPill = ({ value }) => {
  const f = FULFILLMENT.find((x) => x.id === value) || FULFILLMENT[0];
  return <Pill className={f.tone}>{f.name}</Pill>;
};
export const PaymentPill = ({ value }) => <Pill className={PAYMENT_TONE[value] || ''}>{value}</Pill>;

export function Button({ variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'bg-ink text-white hover:bg-black',
    brand: 'bg-brand text-ink hover:bg-brandDark',
    outline: 'bg-white text-ink border border-line hover:border-ink',
    danger: 'bg-white text-danger border border-line hover:border-danger',
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    />
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-[12px] font-bold uppercase tracking-wider text-ink mb-1.5">{label}</span>
      {children}
      {hint && !error && <span className="block text-[12px] text-muted mt-1">{hint}</span>}
      {error && <span className="block text-[12px] text-danger mt-1">{error}</span>}
    </label>
  );
}
export const inputClass =
  'w-full bg-white border border-line rounded-lg px-3 py-2.5 text-[14px] text-ink placeholder:text-muted/70 focus:outline-none focus:border-ink focus:ring-2 focus:ring-brand/40';

export function Banner({ tone = 'error', children, onClose }) {
  const tones = { error: 'bg-red-50 border-red-200 text-red-900', ok: 'bg-green-50 border-green-200 text-green-900', info: 'bg-white border-line text-ink' };
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start justify-between gap-4 border rounded-lg px-4 py-3 text-[14px] ${tones[tone]}`}>
      <span>{children}</span>
      {onClose && <button onClick={onClose} className="text-[12px] font-bold uppercase opacity-70 hover:opacity-100">Dismiss</button>}
    </div>
  );
}

export const Spinner = ({ label = 'Loading' }) => (
  <div className="py-16 text-center text-muted text-[14px]" aria-busy="true">{label}…</div>
);
