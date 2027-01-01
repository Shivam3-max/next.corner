import Link from "next/link";
import Icon from "@/components/Icons";
import Reorder from "@/components/Reorder";
import { rupees } from "@/lib/config";
import { all } from "@/lib/db";
import { needCorner, shopper } from "@/lib/session";
import { STATUS } from "@/lib/labels";
import type { BagItem } from "@/components/Bag";
import type { Order } from "@/lib/types";
export const metadata = { title: "Your orders" };
export default async function Page() {
  const c = await needCorner(), orders = all<Order>("SELECT * FROM orders WHERE customer=? ORDER BY id DESC LIMIT 30", (await shopper()) ?? "");
  if (!orders.length) return <div className="empty tall"><Icon n="receipt" s={48} /><b>No orders yet</b><p>Your orders show up here, with live updates.</p><Link className="btn" href="/">Start shopping</Link></div>;
  return <><h1 className="h1">Your orders</h1><div className="olist">{orders.map((o) => {
    const items = all<BagItem & { qty: number; label: string }>(`SELECT p.id,p.name,p.unit,p.price,p.mrp,p.art,p.color,p.photo,p.store_id,s.name store_name,i.qty,i.name label FROM order_items i JOIN order_stores x ON x.id=i.order_store_id JOIN products p ON p.id=i.product_id JOIN stores s ON s.id=p.store_id WHERE x.order_id=? AND s.corner_id=? AND p.in_stock=1 AND s.paused=0`, o.id, c.id);
    const names = all<{ name: string }>("SELECT i.name FROM order_items i JOIN order_stores x ON x.id=i.order_store_id WHERE x.order_id=?", o.id).map((n) => n.name);
    return <article key={o.id}><Link href={`/orders/${o.code}`}><span className={"pill " + o.status}>{STATUS[o.status]}</span><b>{names.slice(0, 3).join(", ")}{names.length > 3 ? ` and ${names.length - 3} more` : ""}</b><small>{o.code} · {new Date(o.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" })} · {rupees(o.total)}</small></Link>{items.length > 0 && <Reorder items={items} />}</article>; })}</div></>;
}
