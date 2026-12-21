import { audit } from "@/server/db";
import { OrderError } from "@/server/orders";
import { settleCardPayment, validSignature } from "@/server/paystack";

/**
 * Paystack webhook. Accepted only with a valid signature, and even then the
 * transaction is re-verified with Paystack before the order changes.
 * Set the webhook URL in the Paystack dashboard to /api/payments/paystack/webhook.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-paystack-signature"))) return new Response("invalid signature", { status: 401 });
  let ev: { event?: string; data?: { reference?: string } };
  try {
    ev = JSON.parse(raw);
  } catch {
    return new Response("bad body", { status: 400 });
  }
  const ref = ev.data?.reference;
  if (ref && (ev.event === "charge.success" || ev.event === "charge.failed")) {
    try {
      await settleCardPayment(ref);
    } catch (e) {
      if (e instanceof OrderError && e.status === 404) return new Response("ok"); // not one of our payments
      await audit("paystack", "webhook_error", "payments", ref, { message: (e as Error).message }).catch(() => {});
      return new Response("retry", { status: 500 }); // Paystack retries
    }
  }
  return new Response("ok");
}
