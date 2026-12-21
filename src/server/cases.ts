import "server-only";
import {
  CASE_STATUSES,
  CASE_TYPES,
  PARTIES,
  type CaseStatus,
  type CaseType,
  type Party,
  type ProtectionCase,
} from "@/lib/retailers";
import type { Order } from "@/lib/types";
import { audit, db, ensureDb } from "./db";
import { OrderError, getOrder, normalisePhone } from "./orders";

export const MAX_FILES = 3;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MIME = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** The order, if the phone number matches the one used at checkout. */
export async function orderForCustomer(orderId: string, phone: string): Promise<Order> {
  const p = normalisePhone(phone);
  const order = p ? await getOrder(orderId.toUpperCase().slice(0, 20)) : null;
  if (!order || normalisePhone(order.customer.phone) !== p) throw new OrderError("No order matches that order number and phone number.", 404);
  return order;
}

/** What the customer may see: no internal notes. */
export const customerView = (c: ProtectionCase) => ({ ...c, internal: undefined });

function newCaseId() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.getRandomValues(new Uint8Array(8));
  return "CASE-" + Array.from(b, (x) => a[x % a.length]).join("");
}

export async function openCase(form: FormData) {
  await ensureDb();
  const order = await orderForCustomer(str(form.get("orderId"), 20), str(form.get("phone"), 20));
  const type = str(form.get("type"), 60) as CaseType;
  if (!CASE_TYPES.includes(type)) throw new OrderError("Choose what went wrong.");
  const description = str(form.get("description"), 3000);
  if (description.length < 20) throw new OrderError("Describe the problem in a few sentences (at least 20 characters).");
  const productId = str(form.get("productId"), 80);
  if (productId && !order.lines.some((l) => l.productId === productId)) throw new OrderError("That item is not on this order.");

  const files = form.getAll("files").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f && (f as File).size > 0);
  if (files.length > MAX_FILES) throw new OrderError(`Attach up to ${MAX_FILES} files.`);
  for (const f of files) {
    if (!MIME.includes(f.type)) throw new OrderError(`${f.name}: only photos (JPG, PNG, WebP) or PDF.`);
    if (f.size > MAX_FILE_BYTES) throw new OrderError(`${f.name} is larger than 2 MB.`);
  }

  const at = new Date().toISOString();
  const c: ProtectionCase = {
    id: newCaseId(),
    createdAt: at,
    orderId: order.id,
    productId: productId || undefined,
    type,
    description,
    status: "Open",
    responsible: "Not yet determined",
    files: [],
    updates: [{ at, by: "customer", text: description }],
    internal: [],
  };
  const sql = db();
  await sql.query(`INSERT INTO cases (id, order_id, status, data) VALUES ($1, $2, $3, $4)`, [c.id, c.orderId, c.status, JSON.stringify(c)]);
  for (const f of files) {
    const bytes = Buffer.from(await f.arrayBuffer());
    const [row] = (await sql.query(
      `INSERT INTO case_files (case_id, name, mime, size, bytes) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [c.id, f.name.slice(0, 120), f.type, f.size, bytes],
    )) as { id: string }[];
    c.files.push({ id: Number(row.id), name: f.name.slice(0, 120), mime: f.type, size: f.size });
  }
  if (c.files.length) await sql.query(`UPDATE cases SET data = $2 WHERE id = $1`, [c.id, JSON.stringify(c)]);
  await audit("customer", "case_opened", "cases", c.id, { orderId: c.orderId, type, files: c.files.length });
  return c;
}

export async function casesForOrder(orderId: string) {
  const rows = (await db().query(`SELECT data FROM cases WHERE order_id = $1 ORDER BY created_at DESC`, [orderId])) as { data: ProtectionCase }[];
  return rows.map((r) => r.data);
}

async function mutateCase(id: string, fn: (c: ProtectionCase) => ProtectionCase) {
  for (let i = 0; i < 3; i++) {
    const [row] = (await db().query(`SELECT data, updated_at::text AS v FROM cases WHERE id = $1`, [id])) as { data: ProtectionCase; v: string }[];
    if (!row) throw new OrderError("Case not found.", 404);
    const next = fn(row.data);
    const done = (await db().query(
      `UPDATE cases SET data = $2, status = $3, updated_at = now() WHERE id = $1 AND updated_at = $4::timestamptz RETURNING id`,
      [id, JSON.stringify(next), next.status, row.v],
    )) as unknown[];
    if (done.length) return next;
  }
  throw new OrderError("The case was changed at the same time. Reload and try again.", 409);
}

/** Customer adds a message to their own case. */
export async function customerReply(id: string, b: Record<string, unknown>) {
  await ensureDb();
  const order = await orderForCustomer(str(b.orderId, 20), str(b.phone, 20));
  const text = str(b.text, 2000);
  if (text.length < 2) throw new OrderError("Write a message.");
  const c = await mutateCase(id, (x) => {
    if (x.orderId !== order.id) throw new OrderError("Case not found.", 404);
    return { ...x, status: x.status === "Waiting for customer" ? "Investigating" : x.status, updates: [...x.updates, { at: new Date().toISOString(), by: "customer", text }] };
  });
  await audit("customer", "case_reply", "cases", id);
  return c;
}

/** Staff update: status, responsible party, reply to customer, internal note, resolution. */
export async function staffUpdate(id: string, b: Record<string, unknown>) {
  const at = new Date().toISOString();
  const c = await mutateCase(id, (x) => {
    const next = { ...x };
    if (b.status !== undefined) {
      if (!CASE_STATUSES.includes(b.status as CaseStatus)) throw new OrderError("Unknown status.");
      next.status = b.status as CaseStatus;
      if (next.status.startsWith("Resolved") || next.status.startsWith("Closed")) {
        const resolution = str(b.resolution, 1000);
        if (!resolution) throw new OrderError("Explain the outcome to the customer before closing the case.");
        next.resolution = resolution;
        next.updates = [...next.updates, { at, by: "staff", text: resolution }];
      }
    }
    if (b.responsible !== undefined) {
      if (!PARTIES.includes(b.responsible as Party)) throw new OrderError("Unknown party.");
      next.responsible = b.responsible as Party;
    }
    const reply = str(b.reply, 2000);
    if (reply) next.updates = [...next.updates, { at, by: "staff", text: reply }];
    const note = str(b.internal, 2000);
    if (note) next.internal = [...next.internal, { at, text: note }];
    return next;
  });
  await audit("admin", "case_updated", "cases", id, { ...b, reply: b.reply ? "(message)" : undefined });
  return c;
}

export async function allCases() {
  await ensureDb();
  const rows = (await db().query(`SELECT data FROM cases ORDER BY created_at DESC LIMIT 500`)) as { data: ProtectionCase }[];
  return rows.map((r) => r.data);
}

export async function caseFile(caseId: string, fileId: number) {
  const [row] = (await db().query(`SELECT name, mime, bytes FROM case_files WHERE id = $1 AND case_id = $2`, [fileId, caseId])) as {
    name: string;
    mime: string;
    bytes: Buffer | string;
  }[];
  return row ?? null;
}
