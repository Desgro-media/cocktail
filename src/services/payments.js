// ─────────────────────────────────────────────────────────────────────────────
// PAYMENT SERVICE (gateway neutral)
//
// The checkout page only talks to this file. When the client chooses a gateway,
// implement ONE adapter below and set STORE.gateway in src/config/store.js.
// Nothing else in the website needs to change.
//
// SECURITY RULES (apply to every gateway):
//  1. Card details must be typed into the gateway's hosted page or hosted fields
//     (iframe), never into our own inputs. That keeps the store out of heavy PCI scope.
//  2. The secret key lives ONLY on a server. This website (frontend) only ever
//     holds the public/publishable key.
//  3. The order total is calculated on the SERVER. Never trust an amount sent from the browser.
//  4. Payment success is confirmed by the gateway's webhook (server to server),
//     not by the browser landing on a "thank you" page.
//  5. Verify the webhook signature and make order creation idempotent (no double orders).
// ─────────────────────────────────────────────────────────────────────────────

import { STORE } from '../config/store';

/**
 * Adapter shape every gateway must implement:
 *   createPayment({ items, currency, customer, shippingAddress }) -> { redirectUrl } | { clientSecret, ... }
 * Typically this calls OUR server (POST /api/payments/create) which calls the gateway with the secret key.
 */
const loadRazorpay = () =>
  window.Razorpay
    ? Promise.resolve()
    : new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://checkout.razorpay.com/v1/checkout.js';
        s.onload = resolve;
        s.onerror = () => reject(new Error('Could not load the payment window. Check your connection.'));
        document.body.appendChild(s);
      });

const postJson = async (url, body) => {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
};

// Resolves to { status: 'paid', paymentId } | { status: 'cancelled' } | { status: 'error', message }
const razorpay = {
  async createPayment(order) {
    const { ok, data } = await postJson('/api/payments/create', order);
    if (!ok) return { status: 'error', message: data.error || 'Could not start the payment.' };
    try { await loadRazorpay(); } catch (e) { return { status: 'error', message: e.message }; }

    return new Promise((resolve) => {
      let lastError = null; // set when an attempt fails; the customer can still retry inside the Razorpay window
      const rzp = new window.Razorpay({
        key: data.keyId,
        order_id: data.orderId,
        amount: data.amount,
        currency: data.currency,
        name: data.name,
        prefill: { name: order.customer.name, email: order.customer.email, contact: order.customer.phone },
        theme: { color: '#0B0B0B' },
        handler: async (resp) => {
          const v = await postJson('/api/payments/verify', resp);
          resolve(v.ok
            ? { status: 'paid', paymentId: resp.razorpay_payment_id }
            : { status: 'error', message: 'We could not confirm your payment. If money was deducted, message us on WhatsApp with this id: ' + resp.razorpay_payment_id });
        },
        // A failed attempt keeps the Razorpay window open so the customer can retry; closing it resolves below.
        modal: {
          ondismiss: () => resolve(lastError ? { status: 'error', message: lastError } : { status: 'cancelled' }),
        },
      });
      rzp.on('payment.failed', (resp) => {
        lastError = `Payment failed: ${resp.error?.description || 'please try another card or method'}. No money was taken.`;
      });
      rzp.open();
    });
  },
};

const ADAPTERS = {
  razorpay,
  // cashfree: { ... },
  // paypal:   { ... },
  // stripe:   { ... },
};

export const isPaymentConfigured = () => Boolean(STORE.gateway && ADAPTERS[STORE.gateway]);

export async function createPayment(order) {
  if (!isPaymentConfigured()) {
    return { status: 'not_configured' };
  }
  return ADAPTERS[STORE.gateway].createPayment(order);
}
