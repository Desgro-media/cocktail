// /api/admin/catalog   product types (kind=category), "who it's for" sections (kind=section) and collections.
//   GET                                  everything, with how many products use each one
//   POST                                 add      body: { kind, name, desc?, parent?, banner? }
//   PUT    ?kind=&id=                    edit     body: { name, desc?, parent?, banner? }   (the id never changes, so links keep working)
//   DELETE ?kind=&id=[&moveTo=<id>]      delete; products using it are moved to `moveTo` (required for types and
//                                        sections that are in use; products just leave a deleted collection)
//   POST   ?action=reorder               body: { kind, ids: [...] }   order of one list (or one group of sub-sections)
import { json } from '../_lib/order.js';
import { adminOnly, needDb, userError } from '../_lib/admin.js';
import { loadCatalog, slugify, IMAGE_RE } from '../_lib/products.js';

const KINDS = { category: 'categories', section: 'sections', collection: 'collections' };
const LABEL = { category: 'product type', section: 'section', collection: 'collection' };

const readBody = async (request) => {
  try { return await request.json(); } catch { throw userError('Bad request.'); }
};
const kindOf = (k) => {
  if (!KINDS[k]) throw userError('Unknown list.');
  return k;
};
const text = (v, max, label, required) => {
  const s = String(v ?? '').trim();
  if (required && !s) throw userError(`${label} is required.`);
  if (s.length > max) throw userError(`${label} must be at most ${max} characters.`);
  return s;
};

// How many products use each type / section / collection.
async function usage(sql) {
  const products = await sql`SELECT category, sections, collection FROM products`;
  const count = { category: {}, section: {}, collection: {} };
  for (const p of products) {
    count.category[p.category] = (count.category[p.category] || 0) + 1;
    for (const s of p.sections) count.section[s] = (count.section[s] || 0) + 1;
    if (p.collection) count.collection[p.collection] = (count.collection[p.collection] || 0) + 1;
  }
  return count;
}

async function cleanFields(sql, kind, body, selfId = null) {
  const out = {
    name: text(body.name, 60, 'Name', true),
    desc: text(body.desc, kind === 'collection' ? 600 : 200, 'Description'),
    parent: null,
    banner: null,
  };
  if (kind === 'section' && body.parent) {
    const parent = String(body.parent);
    if (parent === selfId) throw userError('A section cannot be inside itself.');
    const [p] = await sql`SELECT parent FROM catalog WHERE kind = 'section' AND id = ${parent}`;
    if (!p) throw userError('The chosen main section no longer exists.');
    if (p.parent) throw userError('Sub-sections can only go one level deep.');
    if (selfId) {
      const [{ n }] = await sql`SELECT count(*)::int AS n FROM catalog WHERE kind = 'section' AND parent = ${selfId}`;
      if (n) throw userError('This section has its own sub-sections, so it cannot go inside another one.');
    }
    out.parent = parent;
  }
  if (kind === 'collection' && body.banner) {
    const banner = String(body.banner).trim();
    if (!IMAGE_RE.test(banner)) throw userError('The banner photo address is not valid. Upload the photo instead.');
    out.banner = banner;
  }
  return out;
}

export const GET = adminOnly(async () => {
  const sql = await needDb();
  const [catalog, counts] = await Promise.all([loadCatalog(), usage(sql)]);
  return json({ catalog, counts });
});

export const POST = adminOnly(async (request) => {
  const sql = await needDb();
  const body = await readBody(request);
  const kind = kindOf(body.kind);

  if (new URL(request.url).searchParams.get('action') === 'reorder') {
    const ids = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 500) : [];
    if (!ids.length) throw userError('Nothing to reorder.');
    // Only the order among the ids sent matters (a list, or the sub-sections of one section).
    await sql.transaction(ids.map((id, i) => sql`UPDATE catalog SET sort_order = ${(i + 1) * 10} WHERE kind = ${kind} AND id = ${id}`));
    return json({ ok: true });
  }

  const f = await cleanFields(sql, kind, body);
  const base = slugify(body.id || f.name) || kind;
  // Pick a free id: name, name-2, name-3, …
  const taken = new Set((await sql`SELECT id FROM catalog WHERE kind = ${kind} AND (id = ${base} OR id LIKE ${base + '-%'})`).map((r) => r.id));
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  const [{ max }] = await sql`SELECT COALESCE(MAX(sort_order), 0)::int AS max FROM catalog WHERE kind = ${kind}`;
  await sql`
    INSERT INTO catalog (kind, id, name, description, parent, banner, sort_order)
    VALUES (${kind}, ${id}, ${f.name}, ${f.desc}, ${f.parent}, ${f.banner}, ${max + 10})`;
  return json({ item: { id, name: f.name, desc: f.desc, parent: f.parent, banner: f.banner } }, 201);
});

export const PUT = adminOnly(async (request) => {
  const sql = await needDb();
  const qs = new URL(request.url).searchParams;
  const kind = kindOf(qs.get('kind'));
  const id = qs.get('id') || '';
  const f = await cleanFields(sql, kind, await readBody(request), id);
  const [row] = await sql`
    UPDATE catalog SET name = ${f.name}, description = ${f.desc}, parent = ${f.parent}, banner = ${f.banner}
    WHERE kind = ${kind} AND id = ${id} RETURNING id`;
  if (!row) throw userError(`This ${LABEL[kind]} no longer exists.`, 404);
  return json({ item: { id, name: f.name, desc: f.desc, parent: f.parent, banner: f.banner } });
});

export const DELETE = adminOnly(async (request) => {
  const sql = await needDb();
  const qs = new URL(request.url).searchParams;
  const kind = kindOf(qs.get('kind'));
  const id = qs.get('id') || '';
  const moveTo = qs.get('moveTo') || '';

  const [row] = await sql`SELECT id FROM catalog WHERE kind = ${kind} AND id = ${id}`;
  if (!row) throw userError(`This ${LABEL[kind]} no longer exists.`, 404);

  if (kind === 'section') {
    const kids = await sql`SELECT name FROM catalog WHERE kind = 'section' AND parent = ${id}`;
    if (kids.length) throw userError(`First move or delete its sub-sections (${kids.map((k) => k.name).join(', ')}).`, 409);
  }

  const used = (await usage(sql))[kind][id] || 0;
  const steps = [];
  if (used && kind !== 'collection') {
    if (!moveTo) throw userError(`${used} product${used === 1 ? ' uses' : 's use'} this ${LABEL[kind]}. Choose where to move ${used === 1 ? 'it' : 'them'}.`, 409);
    if (moveTo === id) throw userError('Choose a different one to move the products to.');
    const [target] = await sql`SELECT id FROM catalog WHERE kind = ${kind} AND id = ${moveTo}`;
    if (!target) throw userError(`The ${LABEL[kind]} to move products to no longer exists.`);
    if (kind === 'category') {
      steps.push(sql`UPDATE products SET category = ${moveTo}, updated_at = now() WHERE category = ${id}`);
    } else {
      steps.push(sql`
        UPDATE products SET updated_at = now(), sections = (
          SELECT COALESCE(jsonb_agg(DISTINCT CASE WHEN x = ${id}::text THEN ${moveTo}::text ELSE x END), '[]'::jsonb)
          FROM jsonb_array_elements_text(sections) AS x)
        WHERE sections @> jsonb_build_array(${id}::text)`);
    }
  }
  if (kind === 'collection') steps.push(sql`UPDATE products SET collection = NULL, updated_at = now() WHERE collection = ${id}`);
  steps.push(sql`DELETE FROM catalog WHERE kind = ${kind} AND id = ${id}`);
  await sql.transaction(steps);
  return json({ ok: true, moved: used });
});
