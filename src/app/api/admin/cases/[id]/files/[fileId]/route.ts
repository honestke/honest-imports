import { requireAdmin } from "@/server/auth";
import { caseFile } from "@/server/cases";

/** Evidence file, staff only. Served as a download with no sniffing so it can't run as a page. */
export async function GET(req: Request, ctx: RouteContext<"/api/admin/cases/[id]/files/[fileId]">) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id, fileId } = await ctx.params;
  const f = await caseFile(id, Number(fileId));
  if (!f) return new Response("Not found", { status: 404 });
  const bytes = typeof f.bytes === "string" ? Buffer.from(f.bytes.replace(/^\\x/, ""), "hex") : Buffer.from(f.bytes);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": f.mime,
      "Content-Disposition": `attachment; filename="${f.name.replace(/[^\w.-]+/g, "_")}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
