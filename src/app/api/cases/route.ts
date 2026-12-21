import { rateLimit } from "@/server/auth";
import { casesForOrder, customerView, openCase, orderForCustomer } from "@/server/cases";
import { OrderError } from "@/server/orders";

const fail = (e: unknown) => {
  if (e instanceof OrderError) return Response.json({ ok: false, reason: e.message }, { status: e.status });
  console.error("[cases]", e);
  return Response.json({ ok: false, reason: "Something went wrong. Please try again." }, { status: 500 });
};

/** Open a protection case on an order (order number + checkout phone), with up to 3 evidence files. */
export async function POST(req: Request) {
  const limited = rateLimit(req, "case", 5, 10 * 60_000);
  if (limited) return limited;
  if (Number(req.headers.get("content-length") ?? 0) > 7 * 1024 * 1024) return Response.json({ ok: false, reason: "Files are too large (2 MB each)." }, { status: 413 });
  try {
    const form = await req.formData();
    const c = await openCase(form);
    return Response.json({ ok: true, case: customerView(c) });
  } catch (e) {
    return fail(e);
  }
}

/** The customer's own cases for an order. */
export async function GET(req: Request) {
  const limited = rateLimit(req, "case-list", 30, 60_000);
  if (limited) return limited;
  const q = new URL(req.url).searchParams;
  try {
    const order = await orderForCustomer(q.get("orderId") ?? "", q.get("phone") ?? "");
    return Response.json({ ok: true, cases: (await casesForOrder(order.id)).map(customerView) });
  } catch (e) {
    return fail(e);
  }
}
