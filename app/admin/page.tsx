import Link from "next/link";
import Act from "@/components/Act";
import Refresh from "@/components/Refresh";
import { adminCancel, adminResetCode } from "@/lib/actions";
import { LIVE_SLOT, RULES, rupees } from "@/lib/config";
import { all, get } from "@/lib/db";
import { PAID, STATUS } from "@/lib/labels";
import { dayStart, monthStart, storeMonth, refundsDue } from "@/lib/money";
import GMap, { type MapPoint } from "@/components/GMap";
import { spot } from "@/lib/geo";
import { shopStates } from "@/lib/shops";
import { mapConf } from "@/lib/services";
import { runnersOut } from "@/lib/track";
import { needStaff } from "@/lib/session";
import type { Order } from "@/lib/types";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await needStaff("admin");
  const searching = !!(await searchParams).q;
  const today = dayStart(), t = get<{ n: number; done: number; sales: number; mins: number | null }>("SELECT count(*) n,COALESCE(sum(status='delivered'),0) done,COALESCE(sum(CASE WHEN status='delivered' THEN total END),0) sales,avg(CASE WHEN status='delivered' THEN (delivered_at-created_at)/60000.0 END) mins FROM orders WHERE created_at>=?", today)!;
  const orders = all<Order & { stores: string; waiting: number }>("SELECT o.*,(SELECT group_concat(s.name,', ') FROM order_stores x JOIN stores s ON s.id=x.store_id WHERE x.order_id=o.id) stores,(SELECT count(*) FROM order_stores x WHERE x.order_id=o.id AND x.status='new') waiting FROM orders o ORDER BY o.status IN('delivered','cancelled'),o.id DESC LIMIT " + (searching ? 2000 : 40));
  const corners = all<{ id: number; name: string; lat: number; lng: number; radius_m: number; runners: number; fees: number }>("SELECT c.id,c.name,c.lat,c.lng,c.radius_m,(SELECT count(*) FROM runners WHERE corner_id=c.id) runners,(SELECT COALESCE(sum(fee),0) FROM orders WHERE corner_id=c.id AND status='delivered' AND delivered_at>=?) fees FROM corners c WHERE status='live'", monthStart());
  const conf = mapConf(), onMap = (id: number): MapPoint[] => [
    ...all<{ id: number; name: string; lat: number; lng: number }>("SELECT id,name,lat,lng FROM stores WHERE corner_id=? AND lat IS NOT NULL", id).map((x) => ({ lat: x.lat, lng: x.lng, id: "s" + x.id, kind: "store" as const, label: x.name })),
    ...orders.filter((o) => o.corner_id === id && o.status !== "delivered" && o.status !== "cancelled" && spot(o.lat, o.lng)).map((o) => ({ lat: o.lat!, lng: o.lng!, id: "o" + o.id, kind: "home" as const, label: o.code })),
    ...runnersOut(id).map((r) => ({ lat: r.lat, lng: r.lng, id: "r" + r.runner_id, kind: "runner" as const, label: r.name }))];
  const q = ((await searchParams).q ?? "").trim().slice(0, 40), found = q ? orders.filter((o) => (o.code + " " + o.name + " " + o.phone).toLowerCase().includes(q.toLowerCase())) : orders;
  const over = get<{ n: number }>("SELECT count(*) n FROM (SELECT max(ends) e FROM store_fees WHERE voided_at IS NULL GROUP BY store_id) WHERE e<=?", Date.now())!.n, back = refundsDue().length, ask = shopStates().filter((s) => s.waiting).length;
  return <><Refresh every={6000} />{(over > 0 || back > 0 || ask > 0) && <p className="note warn">{ask > 0 && <Link href="/admin/growth">{ask} shop{ask === 1 ? "" : "s"} waiting for your approval. </Link>}{back > 0 && <Link href="/admin/money">{back} refund{back === 1 ? "" : "s"} to send. </Link>}{over > 0 && <Link href="/admin/fees">{over} shop fee{over === 1 ? "" : "s"} overdue.</Link>}</p>}<div className="stats"><div><b>{t.n}</b>orders today</div><div><b>{t.done}</b>delivered</div><div><b>{rupees(t.sales)}</b>delivered value</div><div><b>{t.mins == null ? "–" : Math.round(t.mins) + " min"}</b>average time</div></div>
    <section><div className="shead"><h1>Orders</h1><form className="find"><input name="q" defaultValue={q} placeholder="Order number, name or mobile" aria-label="Find an order" /><button className="btn sm ghost">Find</button></form></div><div className="tablewrap"><table><thead><tr><th>Order</th><th>Stores</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>{found.map((o) => { const open = o.status !== "delivered" && o.status !== "cancelled", late = open && o.waiting > 0 && o.slot === LIVE_SLOT && Date.now() - o.created_at > RULES.lateAcceptMs; return <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}><b>{o.code}</b></Link><small>{o.name}, {o.phone}</small></td><td>{o.stores}</td><td>{rupees(o.total)}<small>{o.paid_how ? `Paid: ${PAID[o.paid_how]}` : o.status === "cancelled" ? "" : "Not paid yet"}</small></td><td><span className={"pill " + (late ? "cancelled" : o.status)}>{late ? "Store not answering" : STATUS[o.status]}</span></td><td>{open && <Act kind="ghost sm" confirm="Cancel it?" run={adminCancel.bind(null, o.id)}>Cancel</Act>}{open && o.otp_tries >= 5 && <Act kind="sm" run={adminResetCode.bind(null, o.id)}>Unlock code</Act>}</td></tr>; })}</tbody></table>{!found.length && <p className="lane0">{q ? "No order matches that." : "No orders yet."}</p>}</div></section>
    {conf && corners.map((c) => <section key={"map" + c.id}><h1 className="h1">{c.name}, live</h1><GMap conf={conf} centre={{ lat: c.lat, lng: c.lng }} radius={c.radius_m} zoom={14} points={onMap(c.id)} label={`Live map of ${c.name}`} /><p className="mapkey"><i />Shops<i className="k-home" />Open orders<i className="k-runner" />Runners on a trip</p></section>)}
    {corners.map((c) => { const m = storeMonth(c.id), paidFees = get<{ n: number; t: number }>("SELECT count(*) n,COALESCE(sum(f.amount),0) t FROM store_fees f JOIN stores s ON s.id=f.store_id WHERE s.corner_id=? AND f.voided_at IS NULL AND f.created_at>=?", c.id, monthStart())!, spots = paidFees.t, cost = c.runners * RULES.runnerMonthlyCost, left = spots + c.fees - cost; return <section key={c.id}><h1 className="h1">{c.name}, this month</h1><div className="split"><div className="card bill"><dl><div><dt>Shop fees received, {paidFees.n} payment{paidFees.n === 1 ? "" : "s"}</dt><dd>{rupees(spots)}</dd></div><div><dt>Delivery charges from shoppers</dt><dd>{rupees(c.fees)}</dd></div><div><dt>Runner cost, full month estimate</dt><dd>−{rupees(cost)}</dd></div><div className="sum"><dt>{left < 0 ? "Short by" : "Left over"}</dt><dd>{rupees(Math.abs(left))}</dd></div></dl><p className="mute">Before GST, software and support.</p></div>
      <div className="tablewrap"><table><thead><tr><th>Store</th><th>Orders</th><th>Sales</th></tr></thead><tbody>{m.map((s) => <tr key={s.id}><td>{s.name}</td><td>{s.orders}</td><td>{rupees(s.sales)}</td></tr>)}</tbody></table></div></div></section>; })}</>;
}
