// Cashfree Payment Gateway (PG API version 2023-08-01).
// Env: CASHFREE_APP_ID, CASHFREE_SECRET_KEY, CASHFREE_ENV ("sandbox" for test keys, "production" for live keys).
import crypto from 'node:crypto';

const API_VERSION = '2023-08-01';

// Values pasted into Vercel sometimes carry spaces or line breaks; ignore them.
const env = (name) => String(process.env[name] || '').trim();
const appId = () => env('CASHFREE_APP_ID');
const secret = () => env('CASHFREE_SECRET_KEY');

export const cashfreeMode = () => (env('CASHFREE_ENV').toLowerCase() === 'production' ? 'production' : 'sandbox');
const baseUrl = () => (cashfreeMode() === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg');

export const isConfigured = () => Boolean(appId() && secret());

// Safe description of the configured keys for logs (never prints the secret part).
export const describeKeys = () => {
  const id = appId();
  const sk = secret();
  return `mode=${cashfreeMode()} appId=${id.slice(0, 8)}… (${id.length} chars) secret=${(sk.match(/^cfsk_ma_(test|prod)/) || ['unknown format'])[0]} (${sk.length} chars)`;
};

export async function cashfree(path, { method = 'GET', body } = {}) {
  const res = await fetch(baseUrl() + path, {
    method,
    headers: {
      'x-client-id': appId(),
      'x-client-secret': secret(),
      'x-api-version': API_VERSION,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// Cashfree wants a phone number: 10 digits for India, +<country code><number> otherwise.
export function normalisePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 10) return digits;
  return digits ? `+${digits}` : '';
}

// Webhook signature: base64(HMAC-SHA256(timestamp + rawBody, secret key)).
export function verifyWebhookSignature(rawBody, timestamp, signature) {
  if (!timestamp || !signature) return false;
  const expected = crypto.createHmac('sha256', secret()).update(timestamp + rawBody).digest('base64');
  return expected.length === signature.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

// Returns the successful payment for an order, or null. Server-to-server, so it can be trusted.
export async function findSuccessfulPayment(orderId) {
  const { ok, data } = await cashfree(`/orders/${encodeURIComponent(orderId)}/payments`);
  if (!ok || !Array.isArray(data)) return null;
  return data.find((p) => p.payment_status === 'SUCCESS') || null;
}
