import "server-only";
import {
  CHECKS,
  PILLARS,
  RETAILER_CATEGORIES,
  TRUST_DIMENSIONS,
  approvalGaps,
  blankRetailer,
  slug,
  type CheckResult,
  type CommercialPermissions,
  type Pillar,
  type PillarDecision,
  type RetailerRecord,
  type RetailerStatus,
  type ReturnPolicy,
  type TrustRating,
} from "@/lib/retailers";
import type { Country } from "@/lib/types";
import { audit, db, ensureDb, getRetailers } from "./db";
import { OrderError } from "./orders";

const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
const countries = (v: unknown): Country[] => (Array.isArray(v) ? (["US", "UK"] as Country[]).filter((c) => v.includes(c)) : []);
/** Host plus a country path (apple.com/uk), so one company's country stores can be separate records. */
const siteKey = (u: string) => {
  const x = new URL(u);
  const seg = x.pathname.split("/")[1]?.toLowerCase() ?? "";
  return x.hostname.replace(/^www\./, "") + (/^(us|uk|gb)$/.test(seg) ? "/" + seg : "");
};
const url = (v: unknown) => {
  const s = str(v, 300);
  if (!s) return "";
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
};

export async function getRetailer(id: string) {
  await ensureDb();
  const [row] = (await db().query(`SELECT data, updated_at::text AS v FROM retailers WHERE id = $1`, [id])) as { data: RetailerRecord; v: string }[];
  return row ?? null;
}

/** Read-modify-write with a version check so two edits never overwrite each other. */
async function mutate(id: string, fn: (r: RetailerRecord) => RetailerRecord) {
  for (let i = 0; i < 3; i++) {
    const row = await getRetailer(id);
    if (!row) throw new OrderError("Retailer not found.", 404);
    const next = fn(structuredClone(row.data));
    const done = (await db().query(
      `UPDATE retailers SET data = $2, status = $3, updated_at = now() WHERE id = $1 AND updated_at = $4::timestamptz RETURNING id`,
      [id, JSON.stringify(next), next.status, row.v],
    )) as unknown[];
    if (done.length) return next;
  }
  throw new OrderError("The retailer was changed at the same time. Reload and try again.", 409);
}

/** Add a retailer to the waiting list. It never starts as verified. */
export async function createRetailer(b: Record<string, unknown>) {
  await ensureDb();
  const name = str(b.name, 80);
  if (name.length < 2) throw new OrderError("Enter the retailer's name.");
  const website = url(b.website);
  if (!website) throw new OrderError("Enter the retailer's official website (https://…).");
  const id = slug(name);
  const existing = await getRetailers();
  const host = siteKey(website);
  if (existing.some((r) => r.id === id)) throw new OrderError(`${name} is already in the network.`, 409);
  const dupe = existing.find((r) => r.website && siteKey(r.website) === host);
  if (dupe) throw new OrderError(`${host} already belongs to ${dupe.name}.`, 409);
  const at = new Date().toISOString();
  const r = blankRetailer(name, at, {
    website,
    countriesServed: countries(b.countriesServed),
    categories: (Array.isArray(b.categories) ? b.categories : []).filter((c): c is string => RETAILER_CATEGORIES.includes(c as never)),
    source: str(b.source, 120) || "Added by administrator",
  });
  await db().query(`INSERT INTO retailers (id, status, data) VALUES ($1, $2, $3)`, [r.id, r.status, JSON.stringify(r)]);
  await audit("admin", "retailer_added", "retailers", r.id, { name, website, source: r.source });
  return r;
}

const PILLAR_DECISIONS: PillarDecision[] = ["Not assessed", "Pass", "Pass with conditions", "Fail"];
const CHECK_RESULTS: CheckResult[] = ["Not checked", "Satisfactory", "Concern", "Not applicable"];
const RATINGS: TrustRating[] = ["Not yet assessed", "Strong", "Adequate", "Weak"];
const YNU = ["Yes", "No", "Unknown"] as const;

/** Applies an edit of the review fields. Status only changes through decide(). */
function applyEdit(r: RetailerRecord, b: Record<string, unknown>): RetailerRecord {
  const t = (k: keyof RetailerRecord, n = 600) => (k in b ? str(b[k], n) : (r[k] as string));
  const next: RetailerRecord = {
    ...r,
    pillars: { ...r.pillars },
    checks: { ...r.checks },
    trust: { ...r.trust },
    name: t("name", 80) || r.name,
    website: "website" in b ? url(b.website) || r.website : r.website,
    aliases: Array.isArray(b.aliases) ? b.aliases.map((a) => str(a, 80)).filter(Boolean).slice(0, 10) : r.aliases,
    countryOfRegistration: t("countryOfRegistration", 80),
    countriesServed: "countriesServed" in b ? countries(b.countriesServed) : r.countriesServed,
    categories: Array.isArray(b.categories) ? b.categories.filter((c): c is string => RETAILER_CATEGORIES.includes(c as never)) : r.categories,
    conditions: t("conditions"),
    publicSummary: t("publicSummary", 1000),
    identityVerification: t("identityVerification", 1000),
    shippingPartners: t("shippingPartners"),
    deliveryCoverage: t("deliveryCoverage"),
    averageDelivery: t("averageDelivery", 200),
    supportDetails: t("supportDetails"),
    notes: t("notes", 4000),
  };
  if (b.policy && typeof b.policy === "object") {
    const p = b.policy as Record<string, unknown>;
    const days = p.windowDays === null || p.windowDays === "" ? null : Math.max(0, Math.min(365, Math.round(Number(p.windowDays))));
    const policy: ReturnPolicy = {
      eligible: oneOf(p.eligible, ["Yes", "No", "Some items", "Not recorded"] as const, "Not recorded"),
      windowDays: Number.isFinite(days) ? days : null,
      refundConditions: str(p.refundConditions, 600),
      restockingFee: str(p.restockingFee, 200),
      returnShipping: oneOf(p.returnShipping, ["Retailer pays", "Customer pays", "Depends on reason", "Not recorded"] as const, "Not recorded"),
      internationalReturns: str(p.internationalReturns, 600),
      warranty: str(p.warranty, 600),
      refundProcessing: str(p.refundProcessing, 300),
      sourceUrl: url(p.sourceUrl),
      recordedAt: r.policy.recordedAt,
    };
    // Recording a policy needs the retailer's own page as the source.
    const changed = JSON.stringify({ ...policy, recordedAt: null }) !== JSON.stringify({ ...r.policy, recordedAt: null });
    if (changed) policy.recordedAt = policy.eligible !== "Not recorded" && policy.sourceUrl ? new Date().toISOString() : null;
    next.policy = policy;
  }
  if (b.commercial && typeof b.commercial === "object") {
    const c = b.commercial as Record<string, unknown>;
    next.commercial = {
      method: oneOf(c.method, ["Official API", "Affiliate feed", "Approved commercial agreement", "Manual purchasing only", "Not assessed"] as const, "Not assessed"),
      productSync: oneOf(c.productSync, YNU, "Unknown"),
      directSupplierPayment: oneOf(c.directSupplierPayment, YNU, "Unknown"),
      internationalDropship: oneOf(c.internationalDropship, YNU, "Unknown"),
      notes: str(c.notes, 600),
    } satisfies CommercialPermissions;
  }
  if (b.pillars && typeof b.pillars === "object") {
    const p = b.pillars as Record<string, unknown>;
    for (const k of Object.keys(PILLARS) as Pillar[]) if (k in p) next.pillars[k] = oneOf(p[k], PILLAR_DECISIONS, "Not assessed");
  }
  if (b.checks && typeof b.checks === "object") {
    const c = b.checks as Record<string, { result?: unknown; note?: unknown }>;
    for (const { key } of CHECKS) if (c[key]) next.checks[key] = { result: oneOf(c[key].result, CHECK_RESULTS, "Not checked"), note: str(c[key].note, 400) };
  }
  if (b.trust && typeof b.trust === "object") {
    const tr = b.trust as Record<string, { rating?: unknown; note?: unknown }>;
    for (const k of Object.keys(TRUST_DIMENSIONS) as (keyof typeof TRUST_DIMENSIONS)[]) {
      if (!tr[k]) continue;
      const note = str(tr[k].note, 400);
      // A rating without a supporting note is not evidence; keep it unassessed.
      next.trust[k] = { rating: note ? oneOf(tr[k].rating, RATINGS, "Not yet assessed") : "Not yet assessed", note };
    }
  }
  return next;
}

type Decision = "start_review" | "approve" | "approve_with_conditions" | "suspend" | "reject" | "reverify";

function decide(r: RetailerRecord, action: Decision, b: Record<string, unknown>): RetailerRecord {
  const at = new Date().toISOString();
  const note = str(b.note, 600);
  const to = (status: RetailerStatus, extra: Partial<RetailerRecord> = {}): RetailerRecord => ({
    ...r,
    ...extra,
    status,
    history: [...r.history, { at, action, status, note: note || undefined }],
  });
  switch (action) {
    case "start_review":
    case "reverify":
      if (r.status === "Under Review") throw new OrderError("Already under review.", 409);
      return to("Under Review");
    case "approve":
    case "approve_with_conditions": {
      if (r.status !== "Under Review") throw new OrderError("Start a review before approving.", 409);
      const gaps = approvalGaps(r, action === "approve_with_conditions");
      if (gaps.length) throw new OrderError(`Can't approve yet: ${gaps.join("; ")}.`, 409);
      const next = Date.parse(str(b.nextReviewAt, 40));
      const now = Date.now();
      if (!Number.isFinite(next) || next <= now || next > now + 731 * 864e5) throw new OrderError("Set the next review date (within 2 years).");
      return to(action === "approve" ? "Verified Retailer" : "Verified with Conditions", { lastVerifiedAt: at, nextReviewAt: new Date(next).toISOString() });
    }
    case "suspend":
      if (!note) throw new OrderError("Give the reason for the suspension.");
      return to("Temporarily Suspended");
    case "reject":
      if (!note) throw new OrderError("Give the reason for rejecting.");
      return to("Rejected");
  }
}

export async function updateRetailer(id: string, b: Record<string, unknown>) {
  const action = str(b.action, 40);
  let r: RetailerRecord;
  if (action === "save") {
    r = await mutate(id, (x) => {
      const next = applyEdit(x, (b.patch ?? {}) as Record<string, unknown>);
      // Editing an approved review sends it back for a fresh decision.
      if (next.status === "Verified Retailer" || next.status === "Verified with Conditions") {
        const material = ["pillars", "checks", "policy", "commercial", "conditions"].some(
          (k) => JSON.stringify(next[k as keyof RetailerRecord]) !== JSON.stringify(x[k as keyof RetailerRecord]),
        );
        if (material) {
          next.status = "Under Review";
          next.history = [...next.history, { at: new Date().toISOString(), action: "edited after approval", status: "Under Review" }];
        }
      }
      return next;
    });
  } else if (action === "add_evidence") {
    const label = str(b.label, 200);
    if (label.length < 3) throw new OrderError("Describe the evidence.");
    const link = url(b.url);
    if (b.url && !link) throw new OrderError("The evidence link must start with https://");
    r = await mutate(id, (x) => ({
      ...x,
      evidence: [...x.evidence, { id: crypto.randomUUID().slice(0, 8), at: new Date().toISOString(), label, url: link || undefined, note: str(b.note, 600) || undefined }],
    }));
  } else if (["start_review", "approve", "approve_with_conditions", "suspend", "reject", "reverify"].includes(action)) {
    r = await mutate(id, (x) => decide(x, action as Decision, b));
  } else {
    throw new OrderError("Unknown action.");
  }
  await audit("admin", `retailer_${action}`, "retailers", id, action === "save" ? { fields: Object.keys((b.patch ?? {}) as object) } : b);
  return r;
}

/** Retailer websites customers asked for that are not in the network yet. */
export async function discoverySuggestions(known: RetailerRecord[]) {
  const hosts = new Set(
    known.flatMap((r) => {
      try {
        return [new URL(r.website).hostname.replace(/^www\./, "")];
      } catch {
        return [];
      }
    }),
  );
  const rows = (await db().query(`SELECT data->>'url' AS url, created_at FROM requests ORDER BY created_at DESC LIMIT 500`)) as { url: string }[];
  const counts = new Map<string, number>();
  for (const { url: u } of rows) {
    try {
      const h = new URL(u).hostname.replace(/^www\./, "");
      if ([...hosts].some((k) => h === k || h.endsWith("." + k))) continue;
      counts.set(h, (counts.get(h) ?? 0) + 1);
    } catch {
      /* not a URL */
    }
  }
  return [...counts].map(([host, requests]) => ({ host, requests })).sort((a, b) => b.requests - a.requests).slice(0, 30);
}
