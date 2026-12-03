// GET /api/images?id=<id>   serves a product photo uploaded in the admin panel.
// An id's photo never changes (editing a product uploads a new one), so browsers and Vercel's CDN may cache it for good.
import { db } from './_lib/db.js';

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id || !/^\d{1,18}$/.test(id)) return new Response('Not found', { status: 404 });
  const sql = await db();
  if (!sql) return new Response('Not found', { status: 404 });
  const [row] = await sql`SELECT content_type, data FROM product_images WHERE id = ${id}`;
  if (!row) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(Buffer.from(row.data, 'base64'), {
    headers: {
      'Content-Type': row.content_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
