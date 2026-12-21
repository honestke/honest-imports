import { requireAdmin } from "@/server/auth";
import { allCases } from "@/server/cases";

export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  return Response.json({ ok: true, cases: await allCases() });
}
