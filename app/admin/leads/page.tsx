import Link from "next/link";
import { Give, LeadForm, VisitForm } from "@/components/FieldForms";
import { CATEGORIES } from "@/lib/catalog";
import { rupees } from "@/lib/config";
import { all } from "@/lib/db";
import { day, monthStart } from "@/lib/money";
import { needTeam } from "@/lib/session";
import { LEAD, leadsFor, scores, type LeadStatus } from "@/lib/staffing";
export const metadata = { title: "Leads" };
export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  const me = await needTeam("onboard"), { show = "", q = "" } = await searchParams, boss = me.can("shops"), every = leadsFor(me, "1=1", 2000), f = q.trim().toLowerCase();
  const l = every.filter((x) => (!show || x.status === show) && (!f || `${x.shop} ${x.owner} ${x.phone} ${x.corner} ${x.area} ${x.person}`.toLowerCase().includes(f))).slice(0, 100), corners = all<{ id: number; name: string; city: string }>("SELECT id,name,city FROM corners WHERE demo=0 ORDER BY id").filter((c) => me.inCorner(c.id));
  const team = boss ? scores(monthStart()) : [], people = team.filter((p) => !p.off).map((p) => ({ id: p.id, name: p.name }));
  return <><div className="shead"><h1>Leads</h1><Link className="btn" href="/admin/new">Start a shop</Link></div><p className="mute lead">Every shop we talk to, from the first visit to joining.</p>
    <LeadForm corners={corners.map((c) => ({ ...c }))} cats={CATEGORIES.map((c) => ({ key: c.key, name: c.name }))} />
    {boss && team.length > 0 && <section><h1 className="h1">Team results this month</h1><div className="tablewrap"><table><thead><tr><th>Person</th><th>Leads</th><th>Visits</th><th>Started</th><th>Paid</th><th>Approved</th><th>Cash held</th></tr></thead><tbody>{team.map((p) => <tr key={p.id} className={p.off ? "off" : ""}><td><b>{p.name}</b></td><td>{p.leads}</td><td>{p.visits}</td><td>{p.shops}</td><td><b>{p.paid}</b>{p.target > 0 && ` of ${p.target}`}</td><td>{p.live}</td><td>{rupees(p.cash)}</td></tr>)}</tbody></table></div></section>}
    <nav className="chips wrapc" aria-label="Filter leads">{[["", "All"] as const, ...Object.entries(LEAD).map(([k, v]) => [k, v[0]] as const)].map(([k, n]) => <Link key={k} className={show === k ? "on" : ""} href={k ? `/admin/leads?show=${k}` : "/admin/leads"}>{n} · {k ? every.filter((x) => x.status === (k as LeadStatus)).length : every.length}</Link>)}</nav>
    {l.map((x) => <article className="card req" key={x.id}><span className="grow"><b>{x.store_id ? <Link href={`/admin/stores/${x.store_id}`}>{x.shop}</Link> : x.shop}</b> <span className={"pill " + LEAD[x.status][1]}>{LEAD[x.status][0]}</span><small>{[CATEGORIES.find((c) => c.key === x.cat)?.name, x.corner ?? x.area, x.owner, x.phone].filter(Boolean).join(" · ")}</small><small>{[x.next_at && `Next visit ${day(x.next_at)}`, `${x.visits} visit${x.visits === 1 ? "" : "s"}`, x.last].filter(Boolean).join(" · ")}</small></span>{boss && <Give kind="lead" id={x.id} now={x.staff_id} people={people} />}{x.status !== "joined" && <>{x.phone && <a className="btn sm ghost" href={"tel:+91" + x.phone}>Call</a>}<VisitForm id={x.id} /><Link className="btn sm" href={`/admin/new?lead=${x.id}`}>Start shop</Link></>}</article>)}{!l.length && <p className="lane0">No leads here yet.</p>}</>;
}
