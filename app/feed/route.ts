import type { NextRequest } from "next/server";
import { byIds, onSale } from "@/lib/data";
import { TABS, blocks, inTab } from "@/lib/home";
import { myCorner } from "@/lib/session";
const PER = 3;
/** Shelves for endless scrolling, saved items, and small add-ons for the Bag. */
export async function GET(req: NextRequest) {
  const c = await myCorner(), q = req.nextUrl.searchParams;
  if (!c) return Response.json({ error: "Choose your Corner first." }, { status: 400 });
  const ids = q.get("ids");
  if (ids !== null) return Response.json({ items: byIds(c.id, ids.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100)) });
  if (q.has("small")) { const few = blocks(onSale(c.id).filter((p) => p.price <= 60 && ["produce", "dairy", "grocery", "bakery"].includes(p.cat))); return Response.json({ items: few.slice(0, 10).map((b) => b.items[0]) }); }
  const tab = TABS.find((t) => t.key === q.get("tab")) ?? TABS[0], page = Math.min(99, Math.max(0, Math.trunc(Number(q.get("page"))) || 0));
  const list = blocks(onSale(c.id).filter((p) => inTab(tab, p))), at = page * PER;
  return Response.json({ blocks: list.slice(at, at + PER).map((b) => ({ ...b, items: b.items.slice(0, 6) })), next: at + PER < list.length ? page + 1 : null });
}
