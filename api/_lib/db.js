// Neon Postgres. DATABASE_URL is set in Vercel by the Neon integration (and in .env for local testing).
// Tables are created (and migrated) automatically the first time they are needed:
//   orders          paid / pending / failed orders, plus the admin's fulfilment status
//   products        the catalogue the shop and the admin panel use (seeded once from src/data/products.js)
//   product_images  photos uploaded from the admin panel, served by /api/images?id=<id>
//   catalog         product types, "who it's for" sections and collections (seeded once from src/data/products.js)
import { neon } from '@neondatabase/serverless';
import { PRODUCTS } from '../../src/data/products.js';
import { DEFAULT_CATALOG } from '../../src/data/catalog.js';

const url = process.env.DATABASE_URL;
export const sql = url ? neon(url) : null;

let ready;
export const ensureSchema = () =>
  (ready ??= (async () => {
    // Migration from the first (Razorpay-only) version of this table.
    await sql`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'razorpay_order_id') THEN
          ALTER TABLE orders RENAME COLUMN razorpay_order_id TO gateway_order_id;
          ALTER TABLE orders RENAME COLUMN razorpay_payment_id TO gateway_payment_id;
          ALTER TABLE orders ADD COLUMN IF NOT EXISTS gateway TEXT NOT NULL DEFAULT 'razorpay';
        END IF;
      END $$`;
    await sql`
      CREATE TABLE IF NOT EXISTS orders (
        id                 BIGSERIAL PRIMARY KEY,
        gateway            TEXT NOT NULL,                    -- cashfree | razorpay
        gateway_order_id   TEXT UNIQUE NOT NULL,
        gateway_payment_id TEXT UNIQUE,
        status             TEXT NOT NULL DEFAULT 'created',  -- created | paid | failed
        amount_paise       INTEGER NOT NULL,
        currency           TEXT NOT NULL,
        subtotal           INTEGER NOT NULL,
        shipping           INTEGER NOT NULL,
        items              JSONB NOT NULL,
        customer           JSONB NOT NULL,
        shipping_address   JSONB NOT NULL,
        notes              TEXT,
        failure_reason     TEXT,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
        paid_at            TIMESTAMPTZ
      )`;
    // Admin panel: what has happened to the order after payment.
    await sql`
      ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS fulfillment TEXT NOT NULL DEFAULT 'new',  -- new | processing | shipped | delivered | cancelled
        ADD COLUMN IF NOT EXISTS tracking    TEXT,
        ADD COLUMN IF NOT EXISTS admin_note  TEXT,
        ADD COLUMN IF NOT EXISTS updated_at  TIMESTAMPTZ`;

    await sql`CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT)`;
    await sql`
      CREATE TABLE IF NOT EXISTS products (
        id          TEXT PRIMARY KEY,
        slug        TEXT UNIQUE NOT NULL,
        name        TEXT NOT NULL,
        category    TEXT NOT NULL,
        sections    JSONB NOT NULL,                -- "for": men, ladies, boys, kids-boys, kids-girls
        collection  TEXT,                          -- e.g. christmas
        tagline     TEXT NOT NULL DEFAULT '',
        badge       TEXT,
        description TEXT NOT NULL DEFAULT '',
        details     JSONB NOT NULL DEFAULT '[]',
        sizes       JSONB NOT NULL,
        images      JSONB NOT NULL DEFAULT '[]',
        price       INTEGER NOT NULL,
        mrp         INTEGER NOT NULL,
        in_stock    BOOLEAN NOT NULL DEFAULT true,
        visible     BOOLEAN NOT NULL DEFAULT true,
        reel        TEXT,
        sort_order  INTEGER NOT NULL DEFAULT 0,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS product_images (
        id           BIGSERIAL PRIMARY KEY,
        content_type TEXT NOT NULL,
        data         TEXT NOT NULL,   -- base64
        bytes        INTEGER NOT NULL,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`CREATE TABLE IF NOT EXISTS admin_login_failures (ip TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await sql`
      CREATE TABLE IF NOT EXISTS catalog (
        kind        TEXT NOT NULL,             -- category | section | collection
        id          TEXT NOT NULL,             -- used in links (/shop?category=<id>); never changes
        name        TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        parent      TEXT,                      -- sections only: e.g. kids-boys -> kids
        banner      TEXT,                      -- collections only: photo for the homepage
        sort_order  INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (kind, id)
      )`;
    const catalogSeeded = await sql`SELECT 1 FROM app_meta WHERE key = 'catalog_seeded'`;
    if (!catalogSeeded.length) {
      const rows = [
        ...DEFAULT_CATALOG.categories.map((c) => ['category', c]),
        ...DEFAULT_CATALOG.sections.map((c) => ['section', c]),
        ...DEFAULT_CATALOG.collections.map((c) => ['collection', c]),
      ];
      await sql.transaction([
        ...rows.map(([kind, c], i) => sql`
          INSERT INTO catalog (kind, id, name, description, parent, banner, sort_order)
          VALUES (${kind}, ${c.id}, ${c.name}, ${c.desc || ''}, ${c.parent || null}, ${c.banner || null}, ${(i + 1) * 10})
          ON CONFLICT DO NOTHING`),
        sql`INSERT INTO app_meta (key, value) VALUES ('catalog_seeded', now()::text) ON CONFLICT DO NOTHING`,
      ]);
    }

    // First run only: copy the products from src/data/products.js into the database. After this the
    // admin panel is the place to edit products (deleting every product does not bring them back).
    const seeded = await sql`SELECT 1 FROM app_meta WHERE key = 'products_seeded'`;
    if (!seeded.length) {
      await sql.transaction([
        ...PRODUCTS.map((p, i) => sql`
          INSERT INTO products (id, slug, name, category, sections, collection, tagline, badge, description, details,
                                sizes, images, price, mrp, in_stock, visible, reel, sort_order)
          VALUES (${p.id}, ${p.slug}, ${p.name}, ${p.category}, ${JSON.stringify(p.for)}, ${p.collection || null},
                  ${p.tagline || ''}, ${p.badge || null}, ${p.description || ''}, ${JSON.stringify(p.details || [])},
                  ${JSON.stringify(p.sizes)}, ${JSON.stringify(p.hasPhoto === false ? [] : p.images)}, ${p.price},
                  ${p.mrp || p.price}, ${p.inStock !== false}, true, ${p.reel || null}, ${(i + 1) * 10})
          ON CONFLICT DO NOTHING`),
        sql`INSERT INTO app_meta (key, value) VALUES ('products_seeded', now()::text) ON CONFLICT DO NOTHING`,
      ]);
    }
  })().catch((e) => { ready = undefined; throw e; }));

// Returns the ready-to-use client, or null when DATABASE_URL is not set.
export async function db() {
  if (!sql) return null;
  await ensureSchema();
  return sql;
}

export async function saveNewOrder({ gateway, orderId, amountPaise, currency, order, body }) {
  if (!(await db())) return;
  await sql`
    INSERT INTO orders (gateway, gateway_order_id, amount_paise, currency, subtotal, shipping, items, customer, shipping_address, notes)
    VALUES (${gateway}, ${orderId}, ${amountPaise}, ${currency}, ${order.subtotal}, ${order.shipping},
            ${JSON.stringify(order.lines)}, ${JSON.stringify(body.customer)}, ${JSON.stringify(body.shippingAddress)}, ${String(body.notes || '').slice(0, 2000)})
    ON CONFLICT (gateway_order_id) DO NOTHING`;
}

// Idempotent: the gateway may send the same event more than once, and both verify + webhook call this.
export async function markPaid(orderId, paymentId) {
  if (!(await db())) return;
  await sql`
    UPDATE orders SET status = 'paid', gateway_payment_id = ${String(paymentId)}, paid_at = now(), failure_reason = NULL
    WHERE gateway_order_id = ${orderId} AND status <> 'paid'`;
}

export async function markFailed(orderId, reason) {
  if (!(await db())) return;
  await sql`
    UPDATE orders SET status = 'failed', failure_reason = ${String(reason || '').slice(0, 500)}
    WHERE gateway_order_id = ${orderId} AND status <> 'paid'`;
}
