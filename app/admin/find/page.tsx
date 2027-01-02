import Link from "next/link";
import { rupees } from "@/lib/config";
import { all } from "@/lib/db";
import { STATUS } from "@/lib/labels";
import { needTeam, opensShop, sideSql, viewOf } from "@/lib/session";
import { shopStates } from "@/lib/shops";
import { LEAD, leadsFor } from "@/lib/staffing";
import type { Order } from "@/lib/types";
export const metadata = { title: "Find" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await needTeam(), v = await viewOf(me), q = String((await searchParams).q ?? "").trim().slice(0, 40), f = q.toLowerCase(), has = (...t: (string | null)[]) => t.join(" ").toLowerCase().includes(f);
  const orders = f && me.can("orders") ? all<Order>("SELECT * FROM orders WHERE instr(lower(code||' '||name||' '||phone),?) AND " + sideSql("corner_id", v) + " ORDER BY id DESC LIMIT 20", f) : [], shops = f ? shopStates().filter((s) => v.ids.has(s.corner_id) && opensShop(me, s) && has(s.name, s.owner, s.phone, s.address)).slice(0, 20) : [], leads = f && !v.demo ? leadsFor(me, "1=1", 2000).filter((l) => has(l.shop, l.owner, l.phone)).slice(0, 20) : [];
  return <><h1 className="h1">{q ? `Results for “${q}”` : "Type something to find"}</h1>{q && !orders.length && !shops.length && !leads.length && <p className="lane0">Nothing found. Try an order number, a shop name or a mobile number.</p>}
    {shops.length > 0 && <section className="card"><h2>Shops</h2>{shops.map((s) => <div className="jobline" key={s.id}><span className="grow"><Link href={`/admin/stores/${s.id}`}><b>{s.name}</b></Link><small>{[s.corner, s.owner, s.phone].filter(Boolean).join(" · ")}</small></span><small>{s.state}</small></div>)}</section>}
    {orders.length > 0 && <section className="card"><h2>Orders</h2>{orders.map((o) => <div className="jobline" key={o.id}><span className="grow"><Link href={`/admin/orders/${o.id}`}><b>{o.code}</b></Link><small>{o.name}, {o.phone}</small></span>{rupees(o.total)}<span className={"pill " + o.status}>{STATUS[o.status]}</span></div>)}</section>}
    {leads.length > 0 && <section className="card"><h2>Leads</h2>{leads.map((l) => <div className="jobline" key={l.id}><span className="grow"><Link href={`/admin/leads?q=${encodeURIComponent(l.shop)}`}><b>{l.shop}</b></Link><small>{[l.owner, l.phone, l.person].filter(Boolean).join(" · ")}</small></span><span className={"pill " + LEAD[l.status][1]}>{LEAD[l.status][0]}</span></div>)}</section>}</>;
}
