// Server-side order pricing. The browser sends only product ids, sizes and quantities;
// every price comes from the products table (managed in the admin panel) here on the server, so nobody can
// change the amount they pay.
import { STORE, isShippable, shippingFor, isCourierSeparate } from '../../src/config/store.js';

const MAX_QTY = 50;
const clip = (v, n = 256) => String(v ?? '').slice(0, n);

export function priceOrder(body, products) {
  const { items, customer = {}, shippingAddress = {}, notes = '' } = body || {};
  if (!Array.isArray(items) || items.length === 0 || items.length > 30) throw new Error('Your bag is empty or too large.');

  const country = String(shippingAddress.country || '');
  if (!isShippable(country)) throw new Error('We do not ship to this country yet.');
  if (!customer.name || !customer.email || !customer.phone) throw new Error('Please fill in your name, email and phone.');

  const lines = items.map(({ id, size, qty }) => {
    const p = products.find((x) => x.id === id);
    if (!p || p.inStock === false || p.visible === false) throw new Error('A product in your bag is no longer available.');
    if (!p.sizes.includes(size)) throw new Error(`Size ${size} is not available for ${p.name}.`);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) throw new Error(`Quantity for ${p.name} must be 1 to ${MAX_QTY}.`);
    return { id, name: p.name, size, qty, price: p.price, lineTotal: p.price * qty, image: p.images?.[0] || null };
  });

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const shipping = shippingFor(country);
  const total = subtotal + shipping;

  // Short key/value notes shown in the gateway dashboard (Cashfree "order_tags"), max 256 chars each.
  const tags = {
    customer_name: clip(customer.name),
    email: clip(customer.email),
    phone: clip(customer.phone),
    country,
    address: clip([shippingAddress.line1, shippingAddress.city, shippingAddress.region, shippingAddress.postal, country].filter(Boolean).join(', ')),
    items: clip(lines.map((l) => `${l.qty}x ${l.name} (${l.size})`).join('; ')),
    shipping_inr: isCourierSeparate(country) ? 'international courier charged separately' : String(shipping),
    design_notes: clip(notes),
  };

  return { lines, subtotal, shipping, total, currency: STORE.baseCurrency, tags };
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
