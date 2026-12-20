/**
 * M-Pesa Daraja STK Push (Lipa na M-Pesa Online).
 * Configure in the environment (see .env.example). Without credentials this
 * endpoint answers 503 and the storefront falls back to manual Paybill
 * instructions — it never pretends a payment happened.
 */
const env = () => ({
  key: process.env.MPESA_CONSUMER_KEY,
  secret: process.env.MPESA_CONSUMER_SECRET,
  shortcode: process.env.MPESA_SHORTCODE,
  passkey: process.env.MPESA_PASSKEY,
  callback: process.env.MPESA_CALLBACK_URL,
  base:
    process.env.MPESA_ENV === "production"
      ? "https://api.safaricom.co.ke"
      : "https://sandbox.safaricom.co.ke",
});

function normalisePhone(p: string) {
  const d = p.replace(/\D/g, "");
  if (/^0[17]\d{8}$/.test(d)) return "254" + d.slice(1);
  if (/^254[17]\d{8}$/.test(d)) return d;
  if (/^[17]\d{8}$/.test(d)) return "254" + d;
  return null;
}

export async function POST(request: Request) {
  const c = env();
  if (!c.key || !c.secret || !c.shortcode || !c.passkey || !c.callback) {
    return Response.json(
      { ok: false, configured: false, reason: "M-Pesa is not configured on this server yet." },
      { status: 503 },
    );
  }
  const { phone, amount, orderId } = (await request.json()) as {
    phone: string;
    amount: number;
    orderId: string;
  };
  const msisdn = normalisePhone(phone ?? "");
  const amt = Math.ceil(Number(amount));
  if (!msisdn || !Number.isFinite(amt) || amt < 1 || !orderId) {
    return Response.json({ ok: false, reason: "Invalid phone, amount or order." }, { status: 400 });
  }
  const auth = await fetch(`${c.base}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { authorization: "Basic " + Buffer.from(`${c.key}:${c.secret}`).toString("base64") },
  });
  if (!auth.ok) return Response.json({ ok: false, reason: "M-Pesa auth failed." }, { status: 502 });
  const { access_token } = (await auth.json()) as { access_token: string };
  const ts = new Date()
    .toISOString()
    .replace(/[-:TZ.]/g, "")
    .slice(0, 14);
  const password = Buffer.from(`${c.shortcode}${c.passkey}${ts}`).toString("base64");
  const res = await fetch(`${c.base}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { authorization: `Bearer ${access_token}`, "content-type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: c.shortcode,
      Password: password,
      Timestamp: ts,
      TransactionType: "CustomerPayBillOnline",
      Amount: amt,
      PartyA: msisdn,
      PartyB: c.shortcode,
      PhoneNumber: msisdn,
      CallBackURL: c.callback,
      AccountReference: orderId.slice(0, 12),
      TransactionDesc: "Honest Imports order",
    }),
  });
  const data = await res.json();
  return Response.json({ ok: res.ok && data.ResponseCode === "0", configured: true, data });
}
