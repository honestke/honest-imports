import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { CATEGORIES, SAMPLE_PRODUCTS } from "@/data/catalog";
import { DEFAULT_SETTINGS } from "@/lib/pricing";
import { SEED_RETAILERS } from "@/data/retailers";
import { toPublic, type PublicRetailer, type RetailerRecord } from "@/lib/retailers";
import type { PricingSettings, Product } from "@/lib/types";

/**
 * Postgres (Neon) access. Records keep a few indexed columns plus the full
 * object as JSONB, so the app's types stay the single source of truth.
 */
let client: NeonQueryFunction<false, false> | null = null;

export function db() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not configured");
    client = neon(url);
  }
  return client;
}

export const hasDb = () => !!process.env.DATABASE_URL;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (
     id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
     data jsonb NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS categories (
     id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
     data jsonb NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS products (
     id text PRIMARY KEY,
     data jsonb NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS orders (
     id text PRIMARY KEY,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now(),
     phone text NOT NULL,
     email text NOT NULL,
     total integer NOT NULL,
     payment_status text NOT NULL,
     idempotency_key text UNIQUE,
     data jsonb NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS payments (
     id bigserial PRIMARY KEY,
     order_id text NOT NULL REFERENCES orders(id),
     provider text NOT NULL DEFAULT 'mpesa',
     checkout_request_id text UNIQUE,
     merchant_request_id text,
     amount integer NOT NULL,
     phone text NOT NULL,
     status text NOT NULL,
     receipt text UNIQUE,
     result_code integer,
     result_desc text,
     raw jsonb,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS payments_order_idx ON payments (order_id)`,
  `CREATE TABLE IF NOT EXISTS requests (
     id text PRIMARY KEY,
     created_at timestamptz NOT NULL DEFAULT now(),
     data jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tickets (
     id text PRIMARY KEY,
     created_at timestamptz NOT NULL DEFAULT now(),
     data jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS retailers (
     id text PRIMARY KEY,
     status text NOT NULL,
     data jsonb NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS cases (
     id text PRIMARY KEY,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now(),
     order_id text NOT NULL REFERENCES orders(id),
     status text NOT NULL,
     data jsonb NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS cases_order_idx ON cases (order_id)`,
  `CREATE TABLE IF NOT EXISTS case_files (
     id bigserial PRIMARY KEY,
     case_id text NOT NULL REFERENCES cases(id),
     name text NOT NULL,
     mime text NOT NULL,
     size integer NOT NULL,
     bytes bytea NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS feeds (
     id text PRIMARY KEY,
     data jsonb NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS feed_offers (
     feed_id text NOT NULL,
     external_id text NOT NULL,
     title text NOT NULL,
     data jsonb NOT NULL,
     PRIMARY KEY (feed_id, external_id))`,
  `CREATE TABLE IF NOT EXISTS connector_tests (
     id text PRIMARY KEY,
     data jsonb NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS ledger_entries (
     id bigserial PRIMARY KEY,
     at timestamptz NOT NULL DEFAULT now(),
     order_id text NOT NULL,
     kind text NOT NULL,
     amount numeric(14,2) NOT NULL,
     currency text NOT NULL,
     ref text NOT NULL DEFAULT '',
     note text,
     UNIQUE (order_id, kind, ref))`,
  `CREATE INDEX IF NOT EXISTS ledger_at_idx ON ledger_entries (at DESC)`,
  `CREATE TABLE IF NOT EXISTS app_config (
     id text PRIMARY KEY,
     data jsonb NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS catalog_sync_runs (
     id bigserial PRIMARY KEY,
     at timestamptz NOT NULL DEFAULT now(),
     data jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS audit_log (
     id bigserial PRIMARY KEY,
     at timestamptz NOT NULL DEFAULT now(),
     actor text NOT NULL,
     action text NOT NULL,
     entity text NOT NULL,
     entity_id text,
     detail jsonb)`,
];

let ready: Promise<void> | null = null;

/** Creates tables if missing and seeds the starting catalogue and settings once. */
export function ensureDb() {
  ready ??= (async () => {
    const sql = db();
    for (const stmt of SCHEMA) await sql.query(stmt);
    await sql.query(`INSERT INTO settings (id, data) VALUES (1, $1) ON CONFLICT (id) DO NOTHING`, [JSON.stringify(DEFAULT_SETTINGS)]);
    await sql.query(`INSERT INTO categories (id, data) VALUES (1, $1) ON CONFLICT (id) DO NOTHING`, [JSON.stringify(CATEGORIES)]);
    for (const r of SEED_RETAILERS) {
      await sql.query(`INSERT INTO retailers (id, status, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`, [r.id, r.status, JSON.stringify(r)]);
    }
    const [{ n }] = (await sql.query(`SELECT count(*)::int AS n FROM products`)) as { n: number }[];
    if (n === 0) {
      for (const p of SAMPLE_PRODUCTS) {
        await sql.query(`INSERT INTO products (id, data) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`, [p.id, JSON.stringify(p)]);
      }
    }
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

export async function audit(actor: string, action: string, entity: string, entityId: string | null, detail?: unknown) {
  await db().query(`INSERT INTO audit_log (actor, action, entity, entity_id, detail) VALUES ($1, $2, $3, $4, $5)`, [
    actor,
    action,
    entity,
    entityId,
    detail === undefined ? null : JSON.stringify(detail),
  ]);
}

/* ---------- catalogue ---------- */

export async function getSettings(): Promise<PricingSettings> {
  await ensureDb();
  const [r] = (await db().query(`SELECT data FROM settings WHERE id = 1`)) as { data: PricingSettings }[];
  return { ...DEFAULT_SETTINGS, ...r.data };
}

export async function getCategories() {
  await ensureDb();
  const [r] = (await db().query(`SELECT data FROM categories WHERE id = 1`)) as { data: typeof CATEGORIES }[];
  return r.data;
}

export async function getProducts(): Promise<Product[]> {
  await ensureDb();
  const rows = (await db().query(`SELECT data FROM products ORDER BY (data->>'addedAt') DESC NULLS LAST, id`)) as { data: Product }[];
  return rows.map((r) => r.data);
}

export async function getProductsById(ids: string[]): Promise<Map<string, Product>> {
  await ensureDb();
  const rows = (await db().query(`SELECT data FROM products WHERE id = ANY($1)`, [ids])) as { data: Product }[];
  return new Map(rows.map((r) => [r.data.id, r.data]));
}

/* ---------- retailers ---------- */

export async function getRetailers(): Promise<RetailerRecord[]> {
  await ensureDb();
  const rows = (await db().query(`SELECT data FROM retailers ORDER BY data->>'name'`)) as { data: RetailerRecord }[];
  return rows.map((r) => r.data);
}

export async function getPublicRetailers(now: number): Promise<PublicRetailer[]> {
  return (await getRetailers()).map((r) => toPublic(r, now));
}

/* ---------- server-only configuration (never sent to the browser) ---------- */

export async function getConfig<T>(id: string): Promise<T | null> {
  await ensureDb();
  const r = (await db().query(`SELECT data FROM app_config WHERE id = $1`, [id])) as { data: T }[];
  return r[0]?.data ?? null;
}
export async function setConfig(id: string, data: unknown) {
  await ensureDb();
  await db().query(`INSERT INTO app_config (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = $2, updated_at = now()`, [id, JSON.stringify(data)]);
}
