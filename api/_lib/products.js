// Products in the database: reading, validating admin input, and the fallback to src/data/products.js.
import { PRODUCTS } from '../../src/data/products.js';
import { DEFAULT_CATALOG } from '../../src/data/catalog.js';
import { db } from './db.js';

// Database row -> the shape the website uses (same as src/data/products.js).
export const fromRow = (r) => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  category: r.category,
  for: r.sections,
  collection: r.collection || undefined,
  tagline: r.tagline,
  badge: r.badge || undefined,
  description: r.description,
  details: r.details,
  sizes: r.sizes,
  images: r.images,
  hasPhoto: r.images.length > 0,
  price: r.price,
  mrp: r.mrp,
  inStock: r.in_stock,
  visible: r.visible,
  reel: r.reel || undefined,
  sortOrder: r.sort_order,
  updatedAt: r.updated_at,
});

// Product types, sections and collections in display order. Falls back to the built-in lists without a database.
export async function loadCatalog() {
  const sql = await db();
  if (!sql) return DEFAULT_CATALOG;
  const rows = await sql`SELECT * FROM catalog ORDER BY sort_order, name`;
  const of = (kind) => rows.filter((r) => r.kind === kind);
  return {
    categories: of('category').map((r) => ({ id: r.id, name: r.name, desc: r.description })),
    sections: of('section').map((r) => ({ id: r.id, name: r.name, desc: r.description, parent: r.parent || null })),
    collections: of('collection').map((r) => ({ id: r.id, name: r.name, desc: r.description, banner: r.banner || null })),
  };
}

// All products (admin) or only the ones shown in the shop. Falls back to the built-in list without a database.
export async function listProducts({ includeHidden = false } = {}) {
  const sql = await db();
  if (!sql) return PRODUCTS;
  const rows = includeHidden
    ? await sql`SELECT * FROM products ORDER BY sort_order, created_at`
    : await sql`SELECT * FROM products WHERE visible ORDER BY sort_order, created_at`;
  return rows.map(fromRow);
}

const str = (v, max, label, { required = false } = {}) => {
  const s = String(v ?? '').trim();
  if (required && !s) throw new Error(`${label} is required.`);
  if (s.length > max) throw new Error(`${label} must be at most ${max} characters.`);
  return s;
};
const list = (v, maxItems, maxLen, label) => {
  if (!Array.isArray(v)) throw new Error(`${label} must be a list.`);
  const out = v.map((x) => String(x ?? '').trim()).filter(Boolean);
  if (out.length > maxItems) throw new Error(`${label}: at most ${maxItems} entries.`);
  if (out.some((x) => x.length > maxLen)) throw new Error(`${label}: each entry must be at most ${maxLen} characters.`);
  return out;
};
const money = (v, label) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 1000000) throw new Error(`${label} must be a whole number of rupees (1 to 10,00,000).`);
  return n;
};
export const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

// Photo addresses we accept: our uploads, files in /public/products, or https links.
export const IMAGE_RE = /^(\/api\/images\?id=\d+|\/products\/[A-Za-z0-9/_.-]+\.(jpe?g|png|webp)|https:\/\/[^\s"'<>]+)$/i;

// Checks and cleans what the admin form sends. Throws an Error with a message the admin can read.
export function cleanProduct(input = {}, catalog = DEFAULT_CATALOG) {
  const name = str(input.name, 120, 'Name', { required: true });
  const slug = slugify(input.slug || name);
  if (!slug) throw new Error('The web address (slug) needs letters or numbers.');

  const category = String(input.category || '');
  if (!catalog.categories.some((c) => c.id === category)) throw new Error('Choose a product type.');

  const sections = list(input.for || [], 10, 30, 'Sections');
  if (!sections.length) throw new Error("Choose at least one section (Men's, Ladies', Boys, Kids).");
  if (sections.some((s) => !catalog.sections.some((x) => x.id === s))) throw new Error('A chosen section no longer exists. Pick again.');

  const collection = String(input.collection || '') || null;
  if (collection && !catalog.collections.some((c) => c.id === collection)) throw new Error('The chosen collection no longer exists.');

  const price = money(input.price, 'Price');
  const mrp = input.mrp === '' || input.mrp == null ? price : money(input.mrp, 'MRP');
  if (mrp < price) throw new Error('MRP cannot be lower than the selling price.');

  const sizes = list(input.sizes || [], 20, 20, 'Sizes');
  if (!sizes.length) throw new Error('Add at least one size.');

  const images = list(input.images || [], 10, 500, 'Photos');
  if (images.some((u) => !IMAGE_RE.test(u))) throw new Error('A photo address is not valid. Upload the photo instead.');

  const reel = str(input.reel, 40, 'Instagram reel');
  if (reel && !/^[A-Za-z0-9_-]+$/.test(reel)) throw new Error('Instagram reel must be just the reel code, e.g. DejnJE5h_hw.');

  return {
    slug,
    name,
    category,
    sections,
    collection,
    tagline: str(input.tagline, 160, 'Tagline'),
    badge: str(input.badge, 30, 'Badge') || null,
    description: str(input.description, 3000, 'Description'),
    details: list(input.details || [], 12, 200, 'Highlights'),
    sizes,
    images,
    price,
    mrp,
    inStock: input.inStock !== false,
    visible: input.visible !== false,
    reel: reel || null,
  };
}
