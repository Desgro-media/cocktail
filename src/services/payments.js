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
 *   createPayment(order) -> { status: 'paid', paymentId } | { status: 'cancelled' } | { status: 'error', message }
 * It calls OUR server (POST /api/payments/create), which calls the gateway with the secret key.
 */
const loadScript = (src, globalName) =>
  window[globalName]
    ? Promise.resolve()
    : new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = () => reject(new Error('Could not load the payment window. Check your connection.'));
        document.body.appendChild(s);
      });

const postJson = async (url, body) => {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
};

// Asks our server whether an order is paid (the server checks with the gateway).
export async function verifyPayment(orderId) {
  const { ok, data } = await postJson('/api/payments/verify', { orderId });
  return ok && data.paid ? { status: 'paid', paymentId: data.paymentId } : { status: 'unpaid' };
}

const cashfree = {
  async createPayment(order) {
    const { ok, data } = await postJson('/api/payments/create', order);
    if (!ok) return { status: 'error', message: data.error || 'Could not start the payment.' };
    try { await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js', 'Cashfree'); } catch (e) { return { status: 'error', message: e.message }; }

    // Opens Cashfree Checkout as a popup on our page. Resolves when the customer pays, fails or closes it.
    const result = await window.Cashfree({ mode: data.mode }).checkout({
      paymentSessionId: data.paymentSessionId,
      redirectTarget: '_modal',
    });

    // Never trust the popup's result alone: confirm with our server.
    const verified = await verifyPayment(data.orderId);
    if (verified.status === 'paid') return verified;
    if (result?.error) {
      const msg = String(result.error.message || '');
      if (/close|cancel|dropped/i.test(msg)) return { status: 'cancelled' };
      return { status: 'error', message: `Payment failed: ${msg || 'please try another method'}. No money was taken.` };
    }
    return {
      status: 'error',
      message: `We could not confirm your payment yet. If money was deducted, message us on WhatsApp with order id ${data.orderId}.`,
    };
  },
};

const ADAPTERS = {
  cashfree,
};

export const isPaymentConfigured = () => Boolean(STORE.gateway && ADAPTERS[STORE.gateway]);

export async function createPayment(order) {
  if (!isPaymentConfigured()) {
    return { status: 'not_configured' };
  }
  return ADAPTERS[STORE.gateway].createPayment(order);
}
