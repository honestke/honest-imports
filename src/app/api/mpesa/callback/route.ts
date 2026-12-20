/**
 * Daraja posts the STK result here. Persisting it needs the database layer
 * (Phase 3); until then the result is logged so it can be reconciled.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const cb = body?.Body?.stkCallback;
  console.log("[mpesa-callback]", JSON.stringify({
    checkoutRequestId: cb?.CheckoutRequestID,
    resultCode: cb?.ResultCode,
    resultDesc: cb?.ResultDesc,
    items: cb?.CallbackMetadata?.Item,
  }));
  return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
}
