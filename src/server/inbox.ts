import "server-only";
import { randomBytes } from "node:crypto";
import { audit, db, ensureDb } from "./db";

/** Customer product requests and support tickets. */
export type InboxKind = "requests" | "tickets";

export async function createInbox(kind: InboxKind, data: Record<string, unknown>) {
  await ensureDb();
  const id = (kind === "requests" ? "REQ-" : "SUP-") + randomBytes(5).toString("hex").toUpperCase();
  const row = { ...data, id, createdAt: new Date().toISOString(), status: kind === "requests" ? "New" : "Open" };
  await db().query(`INSERT INTO ${kind} (id, data) VALUES ($1, $2)`, [id, JSON.stringify(row)]);
  await audit("customer", "created", kind, id);
  return row;
}

export async function listInbox(kind: InboxKind) {
  await ensureDb();
  const rows = (await db().query(`SELECT data FROM ${kind} ORDER BY created_at DESC LIMIT 500`)) as { data: Record<string, unknown> }[];
  return rows.map((r) => r.data);
}

export async function patchInbox(kind: InboxKind, id: string, patch: Record<string, unknown>) {
  await ensureDb();
  const r = (await db().query(`UPDATE ${kind} SET data = data || $2::jsonb WHERE id = $1 RETURNING data`, [id, JSON.stringify(patch)])) as { data: Record<string, unknown> }[];
  if (r[0]) await audit("admin", "updated", kind, id, patch);
  return r[0]?.data ?? null;
}
