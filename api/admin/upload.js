// POST /api/admin/upload   body: the image file itself (Content-Type image/jpeg, image/png or image/webp)
// The admin page shrinks photos before sending them, so they stay well under Vercel's 4.5 MB request limit.
// Returns { url } to put in the product's photo list.
import { json } from '../_lib/order.js';
import { adminOnly, needDb, userError } from '../_lib/admin.js';

const MAX_BYTES = 3 * 1024 * 1024;
const SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  'image/webp': (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
};

export const POST = adminOnly(async (request) => {
  const sql = await needDb();
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!SIGNATURES[type]) throw userError('Upload a JPG, PNG or WebP photo.');
  const buf = Buffer.from(await request.arrayBuffer());
  if (!buf.length) throw userError('The photo is empty.');
  if (buf.length > MAX_BYTES) throw userError('The photo is too large (3 MB max).');
  if (!SIGNATURES[type](buf)) throw userError('That file is not a valid photo.');

  const [{ id }] = await sql`
    INSERT INTO product_images (content_type, data, bytes) VALUES (${type}, ${buf.toString('base64')}, ${buf.length}) RETURNING id`;
  return json({ url: `/api/images?id=${id}` }, 201);
});
