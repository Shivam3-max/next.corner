import Act from "@/components/Act";
import DeliverForm from "@/components/DeliverForm";
import Icon from "@/components/Icons";
import Refresh from "@/components/Refresh";
import { runnerPick } from "@/lib/actions";
import { rupees } from "@/lib/config";
import { all, get } from "@/lib/db";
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
  const orders = all<Safe>("SELECT o.id,o.code,o.name,o.phone,o.address,o.note,o.pay,o.total,o.slot,o.status,o.runner_id,o.paid_at FROM orders o JOIN runners r ON r.corner_id=o.corner_id WHERE r.id=? AND o.status IN('placed','packing','on_the_way') AND (o.runner_id IS NULL OR o.runner_id=r.id) ORDER BY o.status='on_the_way' DESC,o.id", s.ref_id);
  const biz = settings(), held = cashWith(s.ref_id)[0].held;
  const d = get<{ n: number }>("SELECT count(*) n FROM orders WHERE runner_id=? AND status='delivered' AND delivered_at>=?", s.ref_id, dayStart())!;
  return <div className="runner"><Refresh every={4000} /><div className="stats"><div><b>{d.n}</b>delivered today</div><div><b>{rupees(held)}</b>cash you are holding</div></div>
    {orders.map((o) => { const parts = partsOf(o.id).filter((p) => p.status !== "rejected"), out = o.status === "on_the_way"; return <article className={"card trip" + (out ? " out" : "")} key={o.id}><div className="shead"><h2>{o.code}</h2><span className={"pill " + o.status}>{out ? "Deliver now" : `${parts.filter((p) => p.status === "picked").length} of ${parts.length} collected`}</span></div>
      {!out && parts.map((p) => <div className="jobline" key={p.id}><Icon n={p.status === "picked" ? "check" : "store"} /><span className="grow"><b>{p.store_name}</b><small>{p.items.filter((i) => i.ok).reduce((t, i) => t + i.qty, 0)} items</small></span>{p.status === "ready" ? <Act run={runnerPick.bind(null, p.id)}>Collected</Act> : <span className={"pill " + p.status}>{PART[p.status]}</span>}</div>)}
      <div className="drop"><Icon n="pin" /><span className="grow"><b>{o.name}</b><br />{o.address}{o.note && <small>{o.note}</small>}</span></div>
      <div className="two"><a className="btn ghost" href={"tel:+91" + o.phone}><Icon n="phone" s={18} />Call</a><a className="btn ghost" target="_blank" rel="noreferrer" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(o.address)}><Icon n="pin" s={18} />Map</a></div>
      {out && <DeliverForm key={String(o.paid_at)} id={o.id} pay={o.pay} total={rupees(o.total)} paid={!!o.paid_at} qr={upiLink(biz, o.total, o.code) && <Qr text={upiLink(biz, o.total, o.code)!} label={`UPI code to pay ${rupees(o.total)}`} />} />}</article>; })}
    {!orders.length && <div className="empty"><b>No trips right now</b><p>New orders appear here on their own.</p></div>}</div>;
}
