// /api/admin/products
//   GET                 every product, hidden ones included
//   POST                add a product                 body: product fields
//   PUT    ?id=<id>     edit a product                body: product fields (all of them)
//   PATCH  ?id=<id>     quick change                  body: { inStock?, visible? }
//   DELETE ?id=<id>     delete a product (and the photos uploaded for it)
//   POST   ?action=reorder  body: { ids: [...] }      set the order products appear in the shop
import { json } from '../_lib/order.js';
import { adminOnly, needDb, userError } from '../_lib/admin.js';
import { cleanProduct, fromRow, listProducts, loadCatalog } from '../_lib/products.js';

const readBody = async (request) => {
  try { return await request.json(); } catch { throw userError('Bad request.'); }
};
const clean = async (body) => {
  const catalog = await loadCatalog();
  try { return cleanProduct(body, catalog); } catch (e) { throw userError(e.message); }
};
const idParam = (request) => {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) throw userError('Missing product id.');
  return id;
};
const slugTaken = (e) => e.code === '23505' || /duplicate key/i.test(e.message);
const uploadedIds = (images) =>
  images.map((u) => /^\/api\/images\?id=(\d+)$/.exec(u)?.[1]).filter(Boolean);

export const GET = adminOnly(async () => {
  await needDb();
  return json({ products: await listProducts({ includeHidden: true }) });
});

export const POST = adminOnly(async (request) => {
  const sql = await needDb();
  const body = await readBody(request);

  if (new URL(request.url).searchParams.get('action') === 'reorder') {
    const ids = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 2000) : [];
    if (!ids.length) throw userError('Nothing to reorder.');
    await sql.transaction(ids.map((id, i) => sql`UPDATE products SET sort_order = ${(i + 1) * 10} WHERE id = ${id}`));
    return json({ ok: true });
  }

  const p = await clean(body);
  try {
    // New products go to the top of the shop.
    const [row] = await sql`
      INSERT INTO products (id, slug, name, category, sections, collection, tagline, badge, description, details,
                            sizes, images, price, mrp, in_stock, visible, reel, sort_order)
      VALUES (${p.slug}, ${p.slug}, ${p.name}, ${p.category}, ${JSON.stringify(p.sections)}, ${p.collection}, ${p.tagline},
              ${p.badge}, ${p.description}, ${JSON.stringify(p.details)}, ${JSON.stringify(p.sizes)}, ${JSON.stringify(p.images)},
              ${p.price}, ${p.mrp}, ${p.inStock}, ${p.visible}, ${p.reel},
              (SELECT COALESCE(MIN(sort_order), 10) - 10 FROM products))
      RETURNING *`;
    return json({ product: fromRow(row) }, 201);
  } catch (e) {
    if (slugTaken(e)) throw userError('Another product already uses this web address (slug). Change the name or slug.');
    throw e;
  }
});

export const PUT = adminOnly(async (request) => {
  const sql = await needDb();
  const id = idParam(request);
  const p = await clean(await readBody(request));
  try {
    const [row] = await sql`
      UPDATE products SET slug = ${p.slug}, name = ${p.name}, category = ${p.category}, sections = ${JSON.stringify(p.sections)},
        collection = ${p.collection}, tagline = ${p.tagline}, badge = ${p.badge}, description = ${p.description},
        details = ${JSON.stringify(p.details)}, sizes = ${JSON.stringify(p.sizes)}, images = ${JSON.stringify(p.images)},
        price = ${p.price}, mrp = ${p.mrp}, in_stock = ${p.inStock}, visible = ${p.visible}, reel = ${p.reel}, updated_at = now()
      WHERE id = ${id}
      RETURNING *`;
    if (!row) throw userError('This product no longer exists.', 404);
    return json({ product: fromRow(row) });
  } catch (e) {
    if (slugTaken(e)) throw userError('Another product already uses this web address (slug).');
    throw e;
  }
});

export const PATCH = adminOnly(async (request) => {
  const sql = await needDb();
  const id = idParam(request);
  const body = await readBody(request);
  const inStock = typeof body.inStock === 'boolean' ? body.inStock : null;
  const visible = typeof body.visible === 'boolean' ? body.visible : null;
  const [row] = await sql`
    UPDATE products SET in_stock = COALESCE(${inStock}::boolean, in_stock), visible = COALESCE(${visible}::boolean, visible), updated_at = now()
    WHERE id = ${id} RETURNING *`;
  if (!row) throw userError('This product no longer exists.', 404);
  return json({ product: fromRow(row) });
});

export const DELETE = adminOnly(async (request) => {
  const sql = await needDb();
  const id = idParam(request);
  const [row] = await sql`DELETE FROM products WHERE id = ${id} RETURNING images`;
  if (!row) throw userError('This product no longer exists.', 404);
  // Remove its uploaded photos unless another product uses them too.
  for (const imageId of uploadedIds(row.images)) {
    const url = `/api/images?id=${imageId}`;
    await sql`DELETE FROM product_images WHERE id = ${imageId}
              AND NOT EXISTS (SELECT 1 FROM products WHERE images @> ${JSON.stringify([url])}::jsonb)`;
  }
  return json({ ok: true });
});
