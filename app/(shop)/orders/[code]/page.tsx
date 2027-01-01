import { notFound } from "next/navigation";
import Pic from "@/components/Pic";
import Icon from "@/components/Icons";
import { CancelButton, SwapButton } from "@/components/OrderBits";
import Refresh from "@/components/Refresh";
import { LIVE_SLOT, rupees } from "@/lib/config";
import { all, get } from "@/lib/db";
import { PART } from "@/lib/labels";
import { partsOf } from "@/lib/orders";
import { needCorner, shopper } from "@/lib/session";
import type { Order } from "@/lib/types";
export const metadata = { title: "Track order" };
const HEAD = { placed: ["Waiting for your stores", "They usually confirm within a couple of minutes."], packing: ["Your stores are packing", "Your Runner collects each bag as soon as it's ready."], on_the_way: ["Your Runner is on the way", "Keep your delivery code ready."], delivered: ["Delivered", "Thanks for shopping at your Corner."], cancelled: ["Order cancelled", "Nothing to pay for this order."] };
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  await needCorner();
  const o = get<Order>("SELECT * FROM orders WHERE code=? AND customer=?", (await params).code, (await shopper()) ?? "");
  if (!o) notFound();
  const parts = partsOf(o.id), at = ["placed", "packing", "on_the_way", "delivered"].indexOf(o.status), active = at >= 0 && at < 3;
  const swaps = new Map(all<{ order_item_id: number; status: string }>("SELECT w.order_item_id,w.status FROM swaps w JOIN order_items i ON i.id=w.order_item_id JOIN order_stores x ON x.id=i.order_store_id WHERE x.order_id=?", o.id).map((w) => [w.order_item_id, w.status]));
  const canSwap = o.status === "delivered" && Date.now() - (o.delivered_at ?? 0) < 864e5;
  return (
    <div className="track">{active && <Refresh every={4000} />}
      <div><section className={"trackhead " + o.status} aria-live="polite"><small>Order {o.code}{active ? ` · ${o.slot}` : ""}</small><h1>{HEAD[o.status][0]}</h1><p>{o.status === "placed" && o.slot !== LIVE_SLOT ? "Stores open at 8 am and will confirm then." : HEAD[o.status][1]}</p>
        {at >= 0 && <ol className="steps">{["Placed", "Packing", "On the way", "Delivered"].map((s, i) => <li key={s} className={i <= at ? "done" : ""}><i>{i <= at && <Icon n="check" s={14} />}</i>{s}</li>)}</ol>}</section>
        {parts.map((p) => <section className="card" key={p.id}><div className="shead"><h2>{p.store_name}</h2><span className={"pill " + p.status}>{PART[p.status]}</span></div>
          {p.items.map((i) => <div className={"bagline" + (i.ok && p.status !== "rejected" ? "" : " gone")} key={i.id}><span className="thumb"><Pic p={i} /></span><span className="grow"><b>{i.name}</b><small>{i.qty} × {i.unit}{i.ok && p.status !== "rejected" ? "" : " · not available, not charged"}</small></span>
            {canSwap && i.ok === 1 && p.status !== "rejected" ? <SwapButton itemId={i.id} status={swaps.get(i.id)} /> : <b>{rupees(i.price * i.qty)}</b>}</div>)}</section>)}</div>
      <aside>{active && <section className="card codebox"><small>Your delivery code</small><b>{o.otp}</b><p>Read it to your Runner only when your order is in your hands.</p></section>}
        <section className="card"><h2>Bill</h2><dl><div><dt>Items</dt><dd>{rupees(o.subtotal)}</dd></div><div><dt>Delivery</dt><dd>{o.fee ? rupees(o.fee) : "Free"}</dd></div><div className="sum"><dt>{o.status === "delivered" ? "Paid" : "To pay"}</dt><dd>{rupees(o.total)}</dd></div></dl><p className="mute">{o.pay === "cash" ? "Cash" : "UPI"} at your door</p></section>
        <section className="card"><h2>Delivering to</h2><p>{o.name}<br />{o.address}</p>{o.note && <p className="mute">Note: {o.note}</p>}</section>
        {o.status === "placed" && <CancelButton code={o.code} />}</aside></div>
  );
}
