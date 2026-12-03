// GET /api/products   the products shown in the shop, plus product types, sections and collections
// (all managed in the admin panel).
// Cached briefly at Vercel's edge, so an admin change shows on the site within about a minute.
import { listProducts, loadCatalog } from './_lib/products.js';

export async function GET() {
  try {
    const [list, catalog] = await Promise.all([listProducts(), loadCatalog()]);
    const products = list.map(({ visible, sortOrder, updatedAt, ...p }) => p);
    return new Response(JSON.stringify({ products, catalog }), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=60' },
    });
  } catch (e) {
    console.error('Could not load products', e.message);
    return new Response(JSON.stringify({ error: 'Could not load products' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
}
