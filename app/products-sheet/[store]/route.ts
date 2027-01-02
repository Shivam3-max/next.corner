import { get } from "@/lib/db";
import { makeSheet } from "@/lib/sheet";
import { editsShop, member, staff } from "@/lib/session";
export async function GET(_: Request, { params }: { params: Promise<{ store: string }> }) {
  const id = Number((await params).store), me = await staff("store"), team = me ? null : await member(), at = get<{ corner_id: number; created_by: number | null }>("SELECT corner_id,created_by FROM stores WHERE id=?", id);
  if (!(me ? me.ref_id === id : team && at && editsShop(team, at))) return new Response("Please sign in", { status: 403 });
  const s = get<{ slug: string }>("SELECT slug FROM stores WHERE id=?", id);
  if (!s) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await makeSheet(id)), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${s.slug}-products.xlsx"`, "Cache-Control": "no-store" } });
}
