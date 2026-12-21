import "server-only";
import type { Availability, CustomsClass, Product } from "@/lib/types";
import { audit, db, ensureDb, getProducts, getRetailers } from "./db";
import { listFeeds, testFeed } from "./suppliers/feed";
import { allPlugins, isEnabled, statusOf } from "./suppliers/registry";
import type { NormalizedOffer, SupplierPlugin } from "./suppliers/types";

/**
 * Phase 3: the catalogue fed by connected retailers.
 *
 *  - importOffers: turns offers from a connected feed or API into catalogue
 *    products. Only what the retailer supplied is copied; weight and size are
 *    left empty, so nothing ships until staff fill them in.
 *  - syncCatalog: re-downloads every connected feed, then re-checks every
 *    linked product. A product whose source answered gets the new price,
 *    stock, photos and check time; one the source no longer lists becomes
 *    Unavailable. A product whose source could not be reached is left alone,
 *    so its price check ages and the shop hides it once it is too old.
 */

const STOCK: Record<NormalizedOffer["stock"], Availability> = {
  in_stock: "In Stock",
  limited: "Limited",
  out_of_stock: "Unavailable",
  unknown: "On Request",
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const importedId = (supplierId: string, externalId: string) => `imp-${slug(supplierId).slice(0, 24)}-${slug(externalId).slice(0, 48)}`;

export interface ImportOptions {
  category: string;
  subcategory: string;
  customsClass: CustomsClass;
}

export function offerToProduct(o: NormalizedOffer, opts: ImportOptions & { retailerName: string }, now: string): Product {
  return {
    id: importedId(o.supplierId, o.externalId),
    name: o.title,
    brand: o.brand ?? "",
    model: o.model ?? "",
    category: opts.category,
    subcategory: opts.subcategory,
    condition: o.condition,
    grade: o.grade,
    country: o.country,
    retailer: opts.retailerName,
    // What kind of seller this is is not known from a feed row; verification lives on the retailer record.
    sellerType: "Unverified Seller",
    verifiedAt: null,
    supplierPrice: o.price,
    currency: o.currency,
    isSample: false,
    priceCheckedAt: o.fetchedAt,
    weightKg: 0,
    dimsCm: [0, 0, 0],
    customsClass: opts.customsClass,
    airEligible: true,
    seaEligible: true,
    availability: STOCK[o.stock],
    description: "",
    specs: o.conditionDetail && o.conditionDetail !== o.condition ? { "Retailer's condition wording": o.conditionDetail } : {},
    warranty: "",
    image: o.images[0],
    images: o.images.slice(1, 8),
    sourceUrl: o.url,
    supplierRef: { supplierId: o.supplierId, externalId: o.externalId },
    family: o.groupId ? `${o.supplierId}:${o.groupId}` : undefined,
    variant: o.colour || o.size ? { colour: o.colour, size: o.size } : undefined,
    gtin: o.gtin,
    tags: ["imported"],
    addedAt: now.slice(0, 10),
  };
}

/** Apply a fresh offer to a linked product. Staff-entered fields (weight, size, category, description) are kept. */
export function refreshFromOffer(p: Product, o: NormalizedOffer): Product {
  return {
    ...p,
    supplierPrice: o.price,
    currency: o.currency,
    availability: STOCK[o.stock],
    priceCheckedAt: o.fetchedAt,
    isSample: false,
    sourceUrl: o.url || p.sourceUrl,
    image: o.images[0] ?? p.image,
    images: o.images.length > 1 ? o.images.slice(1, 8) : p.images,
  };
}

/** Plugins whose data may be used right now: feeds that synced, APIs whose last test passed. */
async function usable(p: SupplierPlugin) {
  if (!isEnabled(p) || !p.getOffer) return false;
  if (p.access === "feed") return !!p.feedConnected;
  if (!p.hasCredentials()) return false;
  return (await statusOf(p)).status === "connected";
}

async function retailerName(p: SupplierPlugin) {
  const r = p.retailerId ? (await getRetailers()).find((x) => x.id === p.retailerId) : undefined;
  return r?.name ?? p.name;
}

async function writeProducts(ps: Product[], { insertOnly = false } = {}) {
  if (!ps.length) return 0;
  const sql = db();
  let n = 0;
  for (let i = 0; i < ps.length; i += 300) {
    const batch = JSON.stringify(ps.slice(i, i + 300));
    const rows = (await sql.query(
      insertOnly
        ? `INSERT INTO products (id, data) SELECT x->>'id', x FROM jsonb_array_elements($1::jsonb) x ON CONFLICT (id) DO NOTHING RETURNING id`
        : `UPDATE products p SET data = x.data, updated_at = now()
           FROM (SELECT y->>'id' AS id, y AS data FROM jsonb_array_elements($1::jsonb) y) x WHERE p.id = x.id RETURNING p.id`,
      [batch],
    )) as unknown[];
    n += rows.length;
  }
  return n;
}

/** Import chosen offers from one connected source. Existing products are never overwritten. */
export async function importOffers(supplierId: string, externalIds: string[], opts: ImportOptions) {
  await ensureDb();
  const plugin = (await allPlugins()).find((p) => p.id === supplierId);
  if (!plugin) return { ok: false as const, reason: "Unknown source." };
  if (!(await usable(plugin))) return { ok: false as const, reason: `${plugin.name} is not connected, so nothing can be imported from it.` };
  const name = await retailerName(plugin);
  const now = new Date().toISOString();
  const products: Product[] = [];
  const failed: string[] = [];
  for (const id of externalIds.slice(0, 100)) {
    try {
      const o = await plugin.getOffer!(id);
      if (o) products.push(offerToProduct(o, { ...opts, retailerName: name }, now));
      else failed.push(id);
    } catch {
      failed.push(id);
    }
  }
  const added = await writeProducts(products, { insertOnly: true });
  await audit("admin", "products_imported", "products", null, { source: supplierId, added, skippedExisting: products.length - added, failed });
  return { ok: true as const, added, existing: products.length - added, failed };
}

export interface SyncReport {
  at: string;
  feeds: { id: string; name: string; ok: boolean; message: string }[];
  sources: { id: string; name: string; checked: number; updated: number; gone: number; errors: number; skipped?: string }[];
  linked: number;
  durationMs: number;
}

const MAX_API_CHECKS = 150;

/** Re-download connected feeds, then refresh every product linked to a source. */
export async function syncCatalog(actor: "cron" | "admin"): Promise<SyncReport> {
  await ensureDb();
  const t0 = Date.now();
  const at = new Date().toISOString();
  const report: SyncReport = { at, feeds: [], sources: [], linked: 0, durationMs: 0 };

  // 1. Feeds that were set up and tested: download again.
  for (const f of await listFeeds()) {
    if (!f.lastTest) continue;
    const { feed } = await testFeed(f, { store: true });
    report.feeds.push({ id: f.id, name: f.name, ok: !!feed.lastSync?.ok, message: feed.lastSync?.message ?? feed.lastTest?.message ?? "" });
  }

  // 2. Linked products, grouped by source.
  const linked = (await getProducts()).filter((p) => p.supplierRef);
  report.linked = linked.length;
  const bySource = new Map<string, Product[]>();
  for (const p of linked) bySource.set(p.supplierRef!.supplierId, [...(bySource.get(p.supplierRef!.supplierId) ?? []), p]);

  const plugins = await allPlugins();
  const changed: Product[] = [];
  for (const [id, ps] of bySource) {
    const plugin = plugins.find((p) => p.id === id);
    const row = { id, name: plugin?.name ?? id, checked: 0, updated: 0, gone: 0, errors: 0 } as SyncReport["sources"][number];
    report.sources.push(row);
    if (!plugin || !(await usable(plugin))) {
      row.skipped = "Not connected: these products keep their last check and leave the shop when it gets too old.";
      continue;
    }
    const limit = plugin.access === "feed" ? ps.length : MAX_API_CHECKS;
    // Oldest checks first, so a capped run still reaches every product over time.
    const queue = [...ps].sort((a, b) => a.priceCheckedAt.localeCompare(b.priceCheckedAt)).slice(0, limit);
    for (const p of queue) {
      try {
        const o = await plugin.getOffer!(p.supplierRef!.externalId);
        row.checked++;
        if (!o) {
          row.gone++;
          changed.push({ ...p, availability: "Unavailable", priceCheckedAt: at });
        } else {
          row.updated++;
          changed.push(refreshFromOffer(p, o));
        }
      } catch {
        row.errors++;
      }
    }
  }
  await writeProducts(changed);

  report.durationMs = Date.now() - t0;
  await db().query(`INSERT INTO catalog_sync_runs (data) VALUES ($1)`, [JSON.stringify(report)]);
  await db().query(`DELETE FROM catalog_sync_runs WHERE id NOT IN (SELECT id FROM catalog_sync_runs ORDER BY at DESC LIMIT 30)`);
  await audit(actor, "catalog_synced", "products", null, { feeds: report.feeds.length, sources: report.sources, linked: report.linked });
  return report;
}

export async function recentSyncRuns(): Promise<SyncReport[]> {
  await ensureDb();
  const rows = (await db().query(`SELECT data FROM catalog_sync_runs ORDER BY at DESC LIMIT 10`)) as { data: SyncReport }[];
  return rows.map((r) => r.data);
}
