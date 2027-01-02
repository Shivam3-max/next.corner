import { openPrint } from "@/lib/prints";
import { shopper, staff } from "@/lib/session";
/** One print file, for the person who sent it or the shop printing it. Everyone else gets "not found". */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id), f = Number.isInteger(id) ? await openPrint(id, { customer: await shopper(), storeId: (await staff("store"))?.ref_id ?? null }) : null;
  if (!f) return new Response("This file is not here. Print files are deleted after the order is done.", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(f.data), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${f.name}"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
}
