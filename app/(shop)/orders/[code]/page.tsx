import { notFound } from "next/navigation";
import Pic from "@/components/Pic";
import Icon from "@/components/Icons";
import { CancelButton, SwapButton } from "@/components/OrderBits";
import PrintLine from "@/components/PrintLine";
import Refresh from "@/components/Refresh";
import PayOnline from "@/components/PayOnline";
import Qr from "@/components/Qr";
import { finishPay, startPay } from "@/lib/actions";
import GMap, { type MapPoint } from "@/components/GMap";
import { distance, metres, ridingMinutes, spot } from "@/lib/geo";
import { mapConf, payOrdersOnline } from "@/lib/services";
import { runnerSpot } from "@/lib/track";
import { settings, upiLink } from "@/lib/settings";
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
  const demo = !!get("SELECT 1 x FROM corners WHERE id=? AND demo=1", o.corner_id), paynow = o.status === "on_the_way" && !o.paid_at, upi = paynow && !demo && o.pay === "upi" ? upiLink(settings(), o.total, o.code) : null;
  const canSwap = o.status === "delivered" && Date.now() - (o.delivered_at ?? 0) < 864e5;
  // The Runner is shown only while this order is on its way, never while they serve someone else.
  const out = o.status === "on_the_way", rider = out ? runnerSpot(o.runner_id) : null, door = spot(o.lat, o.lng), far = rider && door ? metres(rider, door) : null, conf = out ? mapConf() : null;
  const points: MapPoint[] = [...(door ? [{ ...door, id: "home", kind: "home" as const, label: "Your door" }] : []), ...(rider ? [{ lat: rider.lat, lng: rider.lng, id: "runner", kind: "runner" as const, label: "Your Runner" }] : [])];
  return (
    <div className="track">{active && <Refresh every={4000} />}
      <div><section className={"trackhead " + o.status} aria-live="polite"><small>Order {o.code}{active ? ` · ${o.slot}` : ""}</small><h1>{HEAD[o.status][0]}</h1><p>{o.status === "placed" && o.slot !== LIVE_SLOT ? "Your stores confirm when they open." : HEAD[o.status][1]}</p>
        {at >= 0 && <ol className="steps">{["Placed", "Packing", "On the way", "Delivered"].map((s, i) => <li key={s} className={i <= at ? "done" : ""}><i>{i <= at && <Icon n="check" s={14} />}</i>{s}</li>)}</ol>}</section>
        {out && <section className="card livemap"><div className="shead"><h2>{far === null ? rider ? "Your Runner is moving" : "Your Runner has every bag" : far < 120 ? "Your Runner is at your door" : `About ${ridingMinutes(far)} min away`}</h2>{far !== null && far >= 120 && <span className="pill on_the_way">{distance(far)}</span>}</div>
          {conf && points.length > 0 && <GMap conf={conf} centre={points[points.length - 1]} points={points} label="Map of your Runner and your door" />}
          <p className="mute">{rider ? "Updates every few seconds." : "Their position shows here when their phone shares it."}</p></section>}
        {parts.map((p) => <section className="card" key={p.id}><div className="shead"><h2>{p.store_name}</h2><span className={"pill " + p.status}>{PART[p.status]}</span></div>
          {p.items.map((i) => <div className={"bagline" + (i.ok && p.status !== "rejected" ? "" : " gone")} key={i.id}><span className="thumb"><Pic p={i} /></span><span className="grow"><b>{i.name}</b><small>{i.print ? "" : `${i.qty} × `}{i.unit}{i.ok && p.status !== "rejected" ? "" : " · not available, not charged"}</small>{i.print && i.ok === 1 && p.status !== "rejected" && <PrintLine t={i.print} />}</span>
            {canSwap && i.ok === 1 && p.status !== "rejected" ? <SwapButton itemId={i.id} status={swaps.get(i.id)} /> : <b>{rupees(i.price * i.qty)}</b>}</div>)}</section>)}</div>
      <aside>{active && <section className="card codebox"><small>Your delivery code</small><b>{o.otp}</b><p>Read it to your Runner only when your order is in your hands.</p></section>}
        <section className="card"><h2>Bill</h2><dl><div><dt>Items</dt><dd>{rupees(o.subtotal)}</dd></div><div><dt>Delivery</dt><dd>{rupees(o.fee)}</dd></div><div className="sum"><dt>{o.paid_at ? "Paid" : "To pay"}</dt><dd>{rupees(o.total)}</dd></div></dl><p className="mute">{o.paid_how ? { cash: "Paid in cash", upi: "Paid by UPI", razorpay: "Paid online" }[o.paid_how] : `${o.pay === "cash" ? "Cash" : "UPI"} at your door`}</p>{o.refund_due > 0 && <p className="note">{rupees(o.refund_due)} {o.refunded_at ? "has been sent back to you." : "will be sent back to you."}</p>}{paynow && !demo && payOrdersOnline() && <PayOnline about={"Order " + o.code} start={startPay.bind(null, o.code)} finish={finishPay.bind(null, o.code)} failed="Online payment didn't open. Pay your Runner instead." name={o.name} phone={o.phone} label={`Pay ${rupees(o.total)} online`} />}</section>
        {upi && <section className="card qrbox"><h2>Pay by UPI</h2><p className="mute">One payment covers every store in this order.</p><a className="btn wide phoneonly" href={upi}>Pay {rupees(o.total)} in a UPI app</a><Qr text={upi} label={`UPI code to pay ${rupees(o.total)}`} /><small>Paid? Show your Runner the success screen.</small></section>}
        <section className="card"><h2>Delivering to</h2><p>{o.name}<br />{o.address}</p>{o.note && <p className="mute">Note: {o.note}</p>}</section>
        {o.status === "placed" && <CancelButton code={o.code} />}</aside></div>
  );
}
