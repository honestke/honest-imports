import type { ProductRequest, SupportTicket } from "./types";

/** Sends a support message to the server so staff see it; returns the stored ticket. */
export async function sendTicket(t: { subject: string; message: string; contact?: string }): Promise<SupportTicket> {
  const r = await fetch("/api/tickets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(t) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.reason ?? "Could not send your message.");
  return j.ticket;
}

/** Sends a "shop for me" request to the server; returns the stored request. */
export async function sendRequest(req: Omit<ProductRequest, "id" | "createdAt" | "status" | "quote">): Promise<ProductRequest> {
  const r = await fetch("/api/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.reason ?? "Could not send your request.");
  return j.request;
}
