import "server-only";
import { SupplierError } from "./types";

/**
 * JSON fetch for supplier APIs: timeout, one retry on 429/5xx with backoff
 * (honouring Retry-After), and errors classified for connection status.
 */
export async function supplierFetch<T>(url: string, init: RequestInit & { label: string }): Promise<T> {
  let last: SupplierError | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000), cache: "no-store" });
    } catch (e) {
      last = new SupplierError(`${init.label}: network error (${(e as Error).message})`, "unavailable");
      await wait(600);
      continue;
    }
    if (res.ok) return (await res.json()) as T;
    const body = await res.text().catch(() => "");
    const detail = body.slice(0, 300);
    if (res.status === 401 || res.status === 403) throw new SupplierError(`${init.label}: credentials rejected (${res.status}) ${detail}`, "auth", res.status);
    if (res.status === 404) throw new SupplierError(`${init.label}: not found`, "not_found", 404);
    if (res.status === 429 || res.status >= 500) {
      last = new SupplierError(`${init.label}: ${res.status === 429 ? "rate limited" : "server error"} (${res.status})`, res.status === 429 ? "rate_limited" : "unavailable", res.status);
      const ra = Number(res.headers.get("retry-after"));
      await wait(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 5) * 1000 : 800);
      continue;
    }
    throw new SupplierError(`${init.label}: unexpected response ${res.status} ${detail}`, "bad_response", res.status);
  }
  throw last ?? new SupplierError(`${init.label}: failed`, "unavailable");
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const env = (k: string) => {
  const v = process.env[k];
  return v && v.trim() ? v.trim() : undefined;
};
