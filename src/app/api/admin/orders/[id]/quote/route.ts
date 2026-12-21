import type { Country } from "@/lib/types";
import { requireAdmin } from "@/server/auth";
import { getConfig, getProductsById } from "@/server/db";
import { getLiveFx } from "@/server/fx";
import { providerConnected, quoteOrder, type Warehouse } from "@/server/logistics";
import { getOrder } from "@/server/orders";

/** Admin: live carrier quotes (EasyPost) for shipping an order from the warehouse to the customer. */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/orders/[id]/quote">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (!(await providerConnected("easypost")))
    return Response.json({ ok: false, reason: "EasyPost isn't connected. Add EASYPOST_API_KEY and run its test under Logistics." }, { status: 409 });
  const { id } = await ctx.params;
  const o = await getOrder(id);
  if (!o) return Response.json({ ok: false, reason: "Order not found." }, { status: 404 });
  const fx = await getLiveFx();
  if (!fx?.rates.GBP) return Response.json({ ok: false, reason: "Exchange rates unavailable; customs values can't be stated." }, { status: 503 });
  const products = await getProductsById(o.lines.map((l) => l.productId));
  const warehouses = (await getConfig<Partial<Record<Country, Warehouse>>>("warehouses")) ?? {};
  const quotes = await quoteOrder(o, products, warehouses, (a, c) => (c === "USD" ? a : a / fx.rates.GBP));
  return Response.json({ ok: true, quotes, quotedAt: new Date().toISOString() });
}
