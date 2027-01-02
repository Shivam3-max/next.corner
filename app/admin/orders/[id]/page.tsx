import Link from "next/link";
import { notFound } from "next/navigation";
import { rupees } from "@/lib/config";
import { get } from "@/lib/db";
import { PAID, PART, STATUS } from "@/lib/labels";
import { clock } from "@/lib/money";
import { partsOf } from "@/lib/orders";
import { needTeam, reaches } from "@/lib/session";
import type { Order } from "@/lib/types";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await needTeam("orders", "money");
  // The delivery code is left out on purpose: only the shopper should have it.
  const o = get<Omit<Order, "otp"> & { runner: string | null }>("SELECT o.id,o.corner_id,o.code,o.name,o.phone,o.address,o.note,o.pay,o.subtotal,o.fee,o.total,o.status,o.created_at,o.delivered_at,o.paid_at,o.paid_how,o.paid_ref,o.matched_at,o.refund_due,o.refunded_at,r.name runner FROM orders o LEFT JOIN runners r ON r.id=o.runner_id WHERE o.id=?", Number((await params).id));
  if (!o || !reaches(me, o.corner_id)) notFound();
  return <><p className="crumb"><Link href="/admin">Today</Link></p><div className="shead"><h1>Order {o.code}</h1><span className={"pill " + o.status}>{STATUS[o.status]}</span></div><div className="split"><div>{partsOf(o.id).map((p) => <section className="card" key={p.id}><div className="shead"><h2>{p.store_name}</h2><span className={"pill " + p.status}>{PART[p.status]}</span></div>{p.items.map((i) => <div className={"jobline" + (i.ok ? "" : " gone")} key={i.id}><b className="qty">{i.qty}</b><span className="grow">{i.name}<small>{i.unit}</small></span><b>{rupees(i.price * i.qty)}</b></div>)}<p className="mute">This shop’s part: {rupees(p.status === "rejected" ? 0 : p.subtotal)}</p></section>)}</div>
    <div><section className="card"><h2>Shopper</h2><p>{o.name}, <a href={"tel:+91" + o.phone}>{o.phone}</a><br />{o.address}</p>{o.note && <p className="mute">{o.note}</p>}<p className="mute">Placed {clock(o.created_at)}{o.runner ? ` · ${o.runner}` : ""}{o.delivered_at ? ` · Delivered ${clock(o.delivered_at)}` : ""}</p></section>
      <section className="card"><h2>Payment</h2><dl><div><dt>Items</dt><dd>{rupees(o.subtotal)}</dd></div><div><dt>Delivery</dt><dd>{rupees(o.fee)}</dd></div><div className="sum"><dt>Total</dt><dd>{rupees(o.total)}</dd></div></dl><p>{o.paid_how ? `${PAID[o.paid_how]}, ${clock(o.paid_at!)}${o.paid_ref ? `, ref ${o.paid_ref}` : ""}` : `Not paid yet. Chose ${o.pay === "cash" ? "cash" : "UPI"}.`}</p>{o.refund_due > 0 && <p className="note warn">{rupees(o.refund_due)} {o.refunded_at ? "was refunded" : "to refund"}</p>}</section></div></div></>;
}
