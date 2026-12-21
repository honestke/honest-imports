import { rateLimit } from "@/server/auth";
import { createInbox } from "@/server/inbox";

const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Support messages and product enquiries. */
export async function POST(req: Request) {
  const limited = rateLimit(req, "tickets", 6, 60_000);
  if (limited) return limited;
  const b = await req.json().catch(() => ({}));
  const row = { subject: s(b.subject, 200), message: s(b.message, 4000), contact: s(b.contact, 160) };
  if (!row.subject || !row.message) return Response.json({ ok: false, reason: "Subject and message are required." }, { status: 400 });
  return Response.json({ ok: true, ticket: await createInbox("tickets", row) });
}
