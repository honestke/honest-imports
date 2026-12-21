import { rateLimit } from "@/server/auth";
import { createInbox } from "@/server/inbox";

const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** "Shop for me" product requests from customers. */
export async function POST(req: Request) {
  const limited = rateLimit(req, "requests", 6, 60_000);
  if (limited) return limited;
  const b = await req.json().catch(() => ({}));
  const row = {
    url: s(b.url, 600),
    name: s(b.name, 200),
    country: ["US", "UK"].includes(b.country) ? b.country : "Either",
    description: s(b.description, 2000),
    method: ["air", "sea"].includes(b.method) ? b.method : "Either",
    info: s(b.info, 1000),
    contact: s(b.contact, 160),
  };
  if (!row.name || !row.contact) return Response.json({ ok: false, reason: "Product name and contact are required." }, { status: 400 });
  return Response.json({ ok: true, request: await createInbox("requests", row) });
}
