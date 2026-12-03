// Admin panel sign-in. There is one admin password, set as ADMIN_PASSWORD in Vercel (never in the code).
// Signing in sets an httpOnly cookie holding an expiry time signed with a key derived from the password,
// so changing ADMIN_PASSWORD signs everyone out. Optional ADMIN_SESSION_SECRET adds extra key material.
import crypto from 'node:crypto';
import { json } from './order.js';
import { db } from './db.js';

const COOKIE = 'cc_admin';
const SESSION_DAYS = 7;
const MAX_FAILURES = 8; // per IP address, per 15 minutes

const password = () => String(process.env.ADMIN_PASSWORD || '').trim();
export const adminConfigured = () => password().length >= 8;

const key = () =>
  crypto.createHash('sha256').update(`cc-admin-session\n${password()}\n${process.env.ADMIN_SESSION_SECRET || ''}`).digest();
const sign = (payload) => crypto.createHmac('sha256', key()).update(payload).digest('base64url');
const safeEqual = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

const readCookie = (request) => {
  const raw = request.headers.get('cookie') || '';
  const m = raw.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  return m ? decodeURIComponent(m.slice(COOKIE.length + 1)) : '';
};

export function isAdmin(request) {
  if (!adminConfigured()) return false;
  const [exp, sig] = readCookie(request).split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, sign(`v1.${exp}`));
}

const cookie = (request, value, maxAge) => {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
};

export function sessionCookie(request) {
  const exp = String(Date.now() + SESSION_DAYS * 864e5);
  return cookie(request, `${exp}.${sign(`v1.${exp}`)}`, SESSION_DAYS * 86400);
}
export const clearCookie = (request) => cookie(request, '', 0);

const clientIp = (request) =>
  (request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();

// Returns null when the password is right, otherwise an error message.
export async function checkPassword(request, attempt) {
  const sql = await db();
  const ip = clientIp(request);
  if (sql) {
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM admin_login_failures WHERE ip = ${ip} AND at > now() - interval '15 minutes'`;
    if (n >= MAX_FAILURES) return 'Too many wrong attempts. Try again in 15 minutes.';
  }
  if (safeEqual(String(attempt || ''), password())) return null;
  if (sql) {
    await sql`INSERT INTO admin_login_failures (ip) VALUES (${ip})`;
    await sql`DELETE FROM admin_login_failures WHERE at < now() - interval '1 day'`;
  }
  return 'Wrong password.';
}

// Wraps an admin API handler: checks the session, and for changes requires the X-Admin header that only
// our own page sends (a cross-site form cannot set it), on top of the SameSite cookie.
export const adminOnly = (handler) => async (request) => {
  if (!adminConfigured()) return json({ error: 'Admin is not set up. Add ADMIN_PASSWORD (8+ characters) in Vercel.' }, 503);
  if (!isAdmin(request)) return json({ error: 'Please sign in.' }, 401);
  if (request.method !== 'GET' && request.headers.get('x-admin') !== '1') return json({ error: 'Bad request.' }, 400);
  try {
    return await handler(request);
  } catch (e) {
    if (e.expose) return json({ error: e.message }, e.status || 400);
    console.error('Admin API error', request.method, new URL(request.url).pathname, e.message);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
};

// An error whose message is safe to show to the admin.
export const userError = (message, status = 400) => Object.assign(new Error(message), { expose: true, status });

export const needDb = async () => {
  const sql = await db();
  if (!sql) throw userError('The database is not connected (DATABASE_URL is missing).', 503);
  return sql;
};
