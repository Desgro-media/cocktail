// /api/admin/session   GET: am I signed in?   POST { password }: sign in   DELETE: sign out
import { json } from '../_lib/order.js';
import { adminConfigured, isAdmin, checkPassword, sessionCookie, clearCookie } from '../_lib/admin.js';

export async function GET(request) {
  return json({ configured: adminConfigured(), signedIn: isAdmin(request) });
}

export async function POST(request) {
  if (!adminConfigured()) return json({ error: 'Admin is not set up. Add ADMIN_PASSWORD (8+ characters) in Vercel.' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  let problem;
  try {
    problem = await checkPassword(request, body?.password);
  } catch (e) {
    console.error('Admin sign-in check failed', e.message);
    return json({ error: 'Could not sign in. Please try again.' }, 500);
  }
  if (problem) return json({ error: problem }, 401);
  const res = json({ signedIn: true });
  res.headers.append('Set-Cookie', sessionCookie(request));
  return res;
}

export async function DELETE(request) {
  const res = json({ signedIn: false });
  res.headers.append('Set-Cookie', clearCookie(request));
  return res;
}
