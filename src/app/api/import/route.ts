import { extractFromHtml, suggestClass } from "@/lib/extract";
import { identifyStore } from "@/lib/stores";
import { liveSearchPlugins, log } from "@/server/suppliers/registry";

const MAX_BYTES = 3_000_000;

export async function POST(request: Request) {
  let body: { url?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, reason: "Invalid request." }, { status: 400 });
  }
  const url = String(body.url ?? "").trim();
  const store = identifyStore(url);
  if (!store) {
    return Response.json({
      ok: false,
      stage: "identify",
      reason:
        "We don't recognise this website yet. Submit the product manually and our team will quote it.",
    });
  }

  // Prefer an official supplier API when one is connected for this retailer.
  const parsed = new URL(url);
  for (const p of await liveSearchPlugins()) {
    if (!p.fromUrl) continue;
    try {
      const offer = await p.fromUrl(parsed);
      if (offer) {
        return Response.json({
          ok: true,
          stage: "api",
          store,
          data: {
            name: offer.title,
            brand: offer.brand,
            model: offer.model,
            image: offer.images[0],
            price: offer.price,
            currency: offer.currency,
            condition: offer.condition,
            availability: offer.stock,
          },
          offer,
          missing: [],
          currencyMismatch: false,
        });
      }
    } catch (e) {
      log(p.id, "error", `URL lookup failed: ${(e as Error).message}`);
    }
  }

  // Only fetch hosts in the store registry (identifyStore guarantees this).
  let html = "";
  try {
    // Follow redirects by hand so every hop stays on a registered retailer host.
    let target = url;
    let res: Response | null = null;
    for (let hop = 0; hop < 5; hop++) {
      res = await fetch(target, {
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; HonestImportsBot/1.0; product-metadata)",
          accept: "text/html,application/xhtml+xml",
          "accept-language": store.country === "UK" ? "en-GB" : "en-US",
        },
      });
      const loc = res.headers.get("location");
      if (res.status < 300 || res.status >= 400 || !loc) break;
      target = new URL(loc, target).toString();
      if (!identifyStore(target)) throw new Error("redirected off the retailer");
      res = null;
    }
    if (!res) throw new Error("too many redirects");
    if (!res.ok) throw new Error(`retailer responded ${res.status}`);
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      chunks.push(value);
      if (size > MAX_BYTES) break;
    }
    html = new TextDecoder().decode(Buffer.concat(chunks));
  } catch (e) {
    return Response.json({
      ok: false,
      stage: "retrieve",
      store,
      reason: `We recognised ${store.name}, but couldn't read the product page automatically (${(e as Error).message}). Many retailers block automated requests — enter the details below or ask us to quote it.`,
    });
  }

  const data = extractFromHtml(html);
  const missing = (["name", "price", "currency", "image"] as const).filter(
    (k) => data[k] === undefined,
  );
  const expected = store.country === "US" ? "USD" : "GBP";
  const currencyMismatch = data.currency !== undefined && data.currency !== expected;
  return Response.json({
    ok: Boolean(data.name),
    stage: "extracted",
    store,
    data,
    missing,
    currencyMismatch,
    expectedCurrency: expected,
    classification: suggestClass(`${data.name ?? ""} ${data.description ?? ""}`),
    note: "Weight and dimensions are rarely published in page metadata — please confirm or estimate them so we can price freight.",
  });
}
