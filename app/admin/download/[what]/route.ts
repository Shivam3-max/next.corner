import type { NextRequest } from "next/server";
import { all } from "@/lib/db";
import { covers, day, clock, receiptNo, type Fee } from "@/lib/money";
import { csv, customers, shopHealth, span, SPANS } from "@/lib/reports";
import { member, sideSql, viewOf } from "@/lib/session";
import { shopStates } from "@/lib/shops";
import { note } from "@/lib/staffing";
import type { Perm } from "@/lib/team";
type Cell = string | number | null;
/** Which permissions open which file. "Download files" is always needed as well. */
const NEEDS: Record<string, Perm[]> = { orders: ["orders", "money"], shops: ["shops", "reports"], products: ["shops"], fees: ["fees"], payouts: ["money"], customers: ["customers"] };
export async function GET(req: NextRequest, { params }: { params: Promise<{ what: string }> }) {
  const { what } = await params, me = await member(), need = Object.hasOwn(NEEDS, what) ? NEEDS[what] : null;
  if (!need) return new Response("Not found", { status: 404 });
  if (!me || me.mustChange || !me.can("export") || !need.some(me.can)) return new Response("Your login can't download this.", { status: 403 });
  const v = await viewOf(me), one = Number(req.nextUrl.searchParams.get("corner")), view = v.ids.has(one) ? { ...v, ids: new Set([one]) } : v;
  const days = SPANS.find(([d]) => String(d) === req.nextUrl.searchParams.get("days"))?.[0] ?? 90, s = span(days);
  let rows: Cell[][] = [];
  if (what === "orders") {
    const who = me.can("orders"), l = all<{ code: string; created_at: number; corner: string; name: string; phone: string; stores: string; subtotal: number; fee: number; total: number; status: string; paid_how: string | null; paid_ref: string | null; runner: string | null; delivered_at: number | null }>("SELECT o.*,c.name corner,r.name runner,(SELECT group_concat(t.name,', ') FROM order_stores x JOIN stores t ON t.id=x.store_id WHERE x.order_id=o.id) stores FROM orders o JOIN corners c ON c.id=o.corner_id LEFT JOIN runners r ON r.id=o.runner_id WHERE o.created_at>=? AND o.created_at<? AND " + sideSql("o.corner_id", view) + " ORDER BY o.id", s.from, s.to);
    rows = [["Order", "Placed", "Corner", ...(who ? ["Customer", "Mobile"] : []), "Shops", "Items ₹", "Delivery ₹", "Total ₹", "Status", "Paid by", "Reference", "Runner", "Delivered"], ...l.map((o) => [o.code, clock(o.created_at), o.corner, ...(who ? [o.name, o.phone] : []), o.stores, o.subtotal, o.fee, o.total, o.status, o.paid_how, o.paid_ref, o.runner, o.delivered_at ? clock(o.delivered_at) : ""])];
  } else if (what === "shops") {
    const h = new Map(shopHealth(view.ids, s).map((x) => [x.id, x])), full = me.can("shops");
    rows = [["Shop", "Kind", "Corner", ...(full ? ["Owner", "Mobile", "Address"] : []), "State", "Products", "Fee ends", `Sales ₹, ${days} days`, "Orders", "Score"], ...shopStates().filter((x) => view.ids.has(x.corner_id)).map((x) => [x.name, x.cat, x.corner, ...(full ? [x.owner, x.phone, x.address] : []), x.state, x.items, x.ends ? day(x.ends - 1) : "", h.get(x.id)?.sales ?? 0, h.get(x.id)?.orders ?? 0, h.get(x.id)?.score ?? ""])];
  } else if (what === "products") {
    rows = [["Shop", "Product", "Pack", "MRP ₹", "Price ₹", "In stock"], ...all<{ shop: string; name: string; unit: string; mrp: number; price: number; in_stock: number }>("SELECT s.name shop,p.name,p.unit,p.mrp,p.price,p.in_stock FROM products p JOIN stores s ON s.id=p.store_id WHERE " + sideSql("s.corner_id", view) + " ORDER BY s.name,p.name").map((p) => [p.shop, p.name, p.unit, p.mrp, p.price, p.in_stock ? "Yes" : "No"])];
  } else if (what === "fees") {
    rows = [["Receipt", "Date", "Shop", "Amount ₹", "How", "Reference", "Covers", "Recorded by", "State"], ...all<Fee & { name: string; who: string | null }>("SELECT f.*,s.name,COALESCE(w.name,CASE WHEN w.id IS NOT NULL THEN 'Owner' END) who FROM store_fees f JOIN stores s ON s.id=f.store_id LEFT JOIN staff w ON w.id=f.by_staff WHERE f.created_at>=? AND f.created_at<? AND " + sideSql("s.corner_id", view) + " ORDER BY abs(f.id)", s.from, s.to).map((f) => [receiptNo(f.id), clock(f.created_at), f.name, f.amount, f.method, f.ref, covers(f), f.who, f.voided_at ? "Cancelled" : f.to_check ? "Check in bank" : "Received"])];
  } else if (what === "payouts") {
    rows = [["Date", "Shop", "Orders", "Amount ₹", "How", "Reference", "State"], ...all<{ created_at: number; name: string; orders: number; amount: number; method: string; ref: string; voided_at: number | null }>("SELECT p.*,s.name FROM payouts p JOIN stores s ON s.id=p.store_id WHERE p.created_at>=? AND p.created_at<? AND " + sideSql("s.corner_id", view) + " ORDER BY p.id", s.from, s.to).map((p) => [clock(p.created_at), p.name, p.orders, p.amount, p.method, p.ref, p.voided_at ? "Undone" : "Sent"])];
  } else rows = [["Customer", "Mobile", "Corner", "Group", "Orders", "Spent ₹", "First order", "Last order"], ...customers(view.ids).map((c) => [c.name, c.phone, c.corner, c.group, c.orders, c.spent, day(c.first), day(c.last)])];
  note(me, `Downloaded ${what}, ${rows.length - 1} rows`);
  return new Response(csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="nextcorner-${what}.csv"`, "Cache-Control": "no-store" } });
}
