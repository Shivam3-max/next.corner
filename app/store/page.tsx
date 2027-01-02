import Link from "next/link";
import Act from "@/components/Act";
import Alarm from "@/components/Alarm";
import PrintLine from "@/components/PrintLine";
import Refresh from "@/components/Refresh";
import { markUnavailable, setPaused, stepOrder } from "@/lib/actions";
import { LIVE_SLOT, RULES, rupees } from "@/lib/config";
import { all, get } from "@/lib/db";
import { PART } from "@/lib/labels";
import { closesAt, day, feeOf } from "@/lib/money";
import { partsOf } from "@/lib/orders";
import { StoreSpot } from "@/components/SavedSpots";
import HoursForm from "@/components/HoursForm";
import Setup from "@/components/Setup";
import { shopStates } from "@/lib/shops";
import { laterOf, type Hours } from "@/lib/hours";
import { spot } from "@/lib/geo";
import { mapConf } from "@/lib/services";
import { needStaff } from "@/lib/session";
type Row = { id: number; order_id: number; code: string; name: string; created_at: number; slot: string; ostatus: string };
export default async function Page() {
  const s = await needStaff("store"), st = get<Hours & { listed: number; paused: number; lat: number | null; lng: number | null; clat: number; clng: number }>("SELECT s.listed,s.opens,s.closes,s.off_days,s.paused,s.lat,s.lng,c.lat clat,c.lng clng FROM stores s JOIN corners c ON c.id=s.corner_id WHERE s.id=?", s.ref_id)!, fee = feeOf(s.ref_id), unpaid = fee.state === "closed" || fee.state === "never" || fee.state === "waiting";
  // Stores see the shopper's first name only. Address and phone are for the Runner.
  const rows = all<Row>("SELECT x.id,x.order_id,o.code,o.name,o.created_at,o.slot,o.status ostatus FROM order_stores x JOIN orders o ON o.id=x.order_id WHERE x.store_id=? AND x.status IN('new','accepted','ready') AND o.status NOT IN('cancelled','delivered') ORDER BY o.id", s.ref_id);
  const orders = rows.map((r) => ({ ...r, part: partsOf(r.order_id, s.ref_id)[0] })), fresh = orders.filter((o) => o.part.status === "new").length;
  const card = (o: (typeof orders)[number]) => { const late = o.part.status === "new" && o.slot === LIVE_SLOT && Date.now() - o.created_at > RULES.lateAcceptMs; return (
    <article className={"card job " + o.part.status} key={o.id}><div className="shead"><h2>{o.code} · {o.name.split(" ")[0]}</h2><span className={"pill " + (late ? "cancelled" : o.part.status)}>{late ? "Waiting too long" : PART[o.part.status]}</span></div>
      {o.part.items.map((i) => <div className={"jobline" + (i.ok ? "" : " gone")} key={i.id}><b className="qty">{i.qty}</b><span className="grow">{i.name}<small className={i.print ? "spec" : ""}>{i.unit}{i.ok ? "" : i.print ? " · marked as can't print" : " · marked out of stock"}</small>{i.print && i.ok === 1 && <PrintLine t={i.print} shop />}</span>{i.ok === 1 && o.part.status !== "ready" && <Act kind="ghost sm" confirm={i.print ? "Cancel this print?" : "Out of stock?"} run={markUnavailable.bind(null, i.id)}>{i.print ? "Can't print" : "Not available"}</Act>}</div>)}
      <div className="jobfoot"><b>{rupees(o.part.subtotal)}</b><small>{o.slot}</small>{o.part.status === "new" && <><Act kind="ghost" confirm="Reject this order?" run={stepOrder.bind(null, o.part.id, "rejected")}>Reject</Act><Act run={stepOrder.bind(null, o.part.id, "accepted")}>Accept</Act></>}{o.part.status === "accepted" && <Act run={stepOrder.bind(null, o.part.id, "ready")}>Packed and ready</Act>}{o.part.status === "ready" && <small>Give this bag to the Runner</small>}</div></article>); };
  // A new shop sets itself up here. Orders show as well if a shop was hidden while some were open.
  const shop = shopStates(s.ref_id)[0], setup = !shop.listed && <Setup key={shop.left[0]?.key ?? "ready"} storeId={s.ref_id} steps={shop.steps} items={shop.items} sent={shop.waiting} note={shop.review_note} details={{ name: shop.name, owner: shop.owner ?? "", phone: shop.phone ?? "", address: shop.address ?? "" }} hours={{ opens: st.opens, closes: st.closes, off_days: st.off_days }} openFirst={shop.left[0]?.key ?? ""} />;
  const where = !spot(st.lat, st.lng) && <StoreSpot id={s.ref_id} at={null} near={{ lat: st.clat, lng: st.clng }} conf={mapConf()} />;
  if (setup && !orders.length) return <>{setup}{where}</>;
  return <><Refresh every={4000} />{setup}<div className="shead"><h1>Orders</h1><div className="deskbtns"><Alarm fresh={fresh} />{!unpaid && st.listed === 1 && <Act kind={st.paused ? "" : "ghost"} run={setPaused.bind(null, !st.paused)}>{st.paused ? "Open the store" : "Pause the store"}</Act>}</div></div>
    {st.listed === 1 && !unpaid && !st.paused && laterOf(st) && <p className="note">Your shop is outside its opening hours. {laterOf(st)}. Shoppers can order for then.</p>}
    {fee.state === "never" && <p className="note warn">Your shop opens after your first payment. <Link href="/store/earnings">Pay {rupees(RULES.storeFee)}</Link>, and add your products while you wait.</p>}
    {fee.state === "waiting" && st.listed === 1 && <p className="note good">Your shop is approved and paid. It opens when {shop.corner} opens, and your paid month starts that day.</p>}
    {fee.state === "closed" && <p className="note warn">Your shop is closed to new orders because the shop fee is unpaid. <Link href="/store/earnings">Pay {rupees(RULES.storeFee)} to reopen</Link>. Finish any orders below as usual.</p>}
    {fee.state === "over" && <p className="note warn">Your shop fee has ended. <Link href="/store/earnings">Pay {rupees(RULES.storeFee)}</Link> before {day(closesAt(fee.ends!))} to keep taking orders.</p>}
    {fee.state === "soon" && <p className="note">Your shop fee ends on {day(fee.ends! - 1)}. <Link href="/store/earnings">Pay for the next month</Link></p>}
    {!unpaid && st.listed === 1 && st.paused === 1 && <p className="note warn">Your store is closed. Shoppers can see it but can&apos;t order. Press Open the store when you are ready.</p>}
    {where}
    <div className="lanes">{([["New", "new"], ["Packing", "accepted"], ["Ready for the Runner", "ready"]] as const).map(([t, k]) => { const l = orders.filter((o) => o.part.status === k); return <section key={k}><h2>{t}<span>{l.length}</span></h2>{l.length ? l.map(card) : <p className="lane0">{k === "new" ? "New orders appear here with a sound." : "Nothing here."}</p>}</section>; })}</div>
    {!setup && <HoursForm storeId={s.ref_id} now={{ opens: st.opens, closes: st.closes, off_days: st.off_days }} />}</>;
}
