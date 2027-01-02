import Act from "@/components/Act";
import DeliverForm from "@/components/DeliverForm";
import GMap, { type MapPoint } from "@/components/GMap";
import Icon from "@/components/Icons";
import ShareSpot from "@/components/ShareSpot";
import Refresh from "@/components/Refresh";
import { runnerPick } from "@/lib/actions";
import { LIVE_SLOT, rupees } from "@/lib/config";
import { all, get } from "@/lib/db";
import { directions, distance, metres, spot, type Spot } from "@/lib/geo";
import { mapConf } from "@/lib/services";
import { onTrip, runnerSpot } from "@/lib/track";
import { PART } from "@/lib/labels";
import { cashWith, dayStart } from "@/lib/money";
import Qr from "@/components/Qr";
import { settings, upiLink } from "@/lib/settings";
import { partsOf } from "@/lib/orders";
import { needStaff } from "@/lib/session";
import type { Order } from "@/lib/types";
type Safe = Omit<Order, "otp" | "customer">;
export default async function Page() {
  const s = await needStaff("runner");
  const orders = all<Safe>("SELECT o.id,o.code,o.name,o.phone,o.address,o.note,o.pay,o.total,o.slot,o.status,o.runner_id,o.paid_at,o.lat,o.lng FROM orders o JOIN runners r ON r.corner_id=o.corner_id WHERE r.id=? AND o.status IN('placed','packing','on_the_way') AND (o.runner_id IS NULL OR o.runner_id=r.id) ORDER BY o.status='on_the_way' DESC,o.id", s.ref_id);
  const c = get<{ demo: number; name: string; city: string; pins: string }>("SELECT c.demo,c.name,c.city,c.pins FROM corners c JOIN runners r ON r.corner_id=c.id WHERE r.id=?", s.ref_id)!, me = runnerSpot(s.ref_id), conf = mapConf(), busy = onTrip(s.ref_id);
  const shops = new Map(all<{ id: number; lat: number | null; lng: number | null }>("SELECT s.id,s.lat,s.lng FROM stores s JOIN runners r ON r.corner_id=s.corner_id WHERE r.id=?", s.ref_id).map((x) => [x.id, spot(x.lat, x.lng)]));
  const away = (p: Spot | null) => (me && p ? ` · ${distance(metres(me, p))} away` : "");
  const biz = settings(), held = cashWith(s.ref_id)[0].held;
  const d = get<{ n: number }>("SELECT count(*) n FROM orders WHERE runner_id=? AND status='delivered' AND delivered_at>=?", s.ref_id, dayStart())!;
  return <div className="runner"><Refresh every={4000} /><ShareSpot on={busy} /><div className="stats"><div><b>{d.n}</b>delivered today</div><div><b>{rupees(held)}</b>cash you are holding</div></div>
    {orders.map((o) => { const parts = partsOf(o.id).filter((p) => p.status !== "rejected"), out = o.status === "on_the_way", door = spot(o.lat, o.lng), left = parts.filter((p) => p.status !== "picked").map((p) => shops.get(p.store_id) ?? null).filter((x): x is Spot => !!x);
    const address = `${o.address}, ${c.name.replace(/ Corner$/, "")}, ${c.city} ${(JSON.parse(c.pins) as string[])[0] ?? ""}`.trim(), go = directions(door ?? address, out ? [] : left);
    const pts: MapPoint[] = [...(door ? [{ ...door, id: "home", kind: "home" as const, label: o.name }] : []), ...(out ? [] : parts.flatMap((p) => { const x = shops.get(p.store_id); return x ? [{ ...x, id: "s" + p.store_id, kind: "store" as const, label: p.store_name }] : []; })), ...(me ? [{ lat: me.lat, lng: me.lng, id: "me", kind: "runner" as const, label: "You" }] : [])]; return <article className={"card trip" + (out ? " out" : "")} key={o.id}><div className="shead"><h2>{o.code}{o.slot !== LIVE_SLOT && <small className="forlater">For {o.slot}</small>}</h2><span className={"pill " + o.status}>{out ? "Deliver now" : `${parts.filter((p) => p.status === "picked").length} of ${parts.length} collected`}</span></div>
      {!out && parts.map((p) => <div className="jobline" key={p.id}><Icon n={p.status === "picked" ? "check" : "store"} /><span className="grow"><b>{p.store_name}</b><small>{p.items.filter((i) => i.ok).reduce((t, i) => t + i.qty, 0)} items{p.status === "picked" ? "" : away(shops.get(p.store_id) ?? null)}</small></span>{p.status !== "picked" && shops.get(p.store_id) && <a className="round" aria-label={`Directions to ${p.store_name}`} target="_blank" rel="noreferrer" href={directions(shops.get(p.store_id)!)}><Icon n="pin" s={19} /></a>}{p.status === "ready" ? <Act run={runnerPick.bind(null, p.id)}>Collected</Act> : <span className={"pill " + p.status}>{PART[p.status]}</span>}</div>)}
      <div className="drop"><Icon n="pin" /><span className="grow"><b>{o.name}</b>{away(door)}<br />{o.address}{door && <small>Exact door point added</small>}{o.note && <small>{o.note}</small>}</span></div>
      {conf && o.runner_id === s.ref_id && pts.length > 1 && <GMap conf={conf} centre={pts[0]} points={pts} label={`Map for ${o.code}`} />}
      <div className="two"><a className="btn ghost" href={"tel:+91" + o.phone}><Icon n="phone" s={18} />Call</a><a className={"btn" + (out ? "" : " ghost")} target="_blank" rel="noreferrer" href={go}><Icon n="pin" s={18} />{out ? "Directions" : "Full route"}</a></div>
      {out && <DeliverForm key={String(o.paid_at)} id={o.id} pay={o.pay} total={rupees(o.total)} paid={!!o.paid_at} qr={c.demo ? <b>Demo: your UPI scanner shows here</b> : upiLink(biz, o.total, o.code) && <Qr text={upiLink(biz, o.total, o.code)!} label={`UPI code to pay ${rupees(o.total)}`} />} />}</article>; })}
    {!orders.length && <div className="empty"><b>No trips right now</b><p>New orders appear here on their own.</p></div>}</div>;
}
