import Link from "next/link";
import { rupees } from "@/lib/config";
import { all } from "@/lib/db";
import { clock, covers, dayStart, monthStart, receiptNo, type Fee } from "@/lib/money";
import { needTeam } from "@/lib/session";
import { shopStates } from "@/lib/shops";
import { LEAD, leadsFor, scores } from "@/lib/staffing";
import { VisitForm } from "@/components/FieldForms";
export const metadata = { title: "My day" };
export default async function Page() {
  const me = await needTeam("onboard"), s = scores(monthStart(), me.id)[0], end = dayStart() + 864e5;
  const due = leadsFor(me, `l.staff_id=${me.id} AND l.status NOT IN('no','joined') AND (l.next_at<${end} OR (l.next_at IS NULL AND l.status='new'))`), mine = shopStates().filter((x) => x.created_by === me.id), todo = mine.filter((x) => !x.listed);
  const fees = all<Fee & { name: string }>("SELECT f.*,s.name FROM store_fees f JOIN stores s ON s.id=f.store_id WHERE f.by_staff=? ORDER BY f.id DESC LIMIT 15", me.id), pct = s?.target ? Math.min(100, Math.round((s.paid / s.target) * 100)) : 0;
  const shop = (x: (typeof mine)[number]) => <article className="card req" key={x.id}><span className="grow"><b><Link href={`/admin/stores/${x.id}`}>{x.name}</Link></b><small>{x.corner}{x.phone ? ` · ${x.phone}` : ""}</small><small>{x.listed ? x.state : x.left.length ? `Still to do: ${x.left.map((l) => l.title.toLowerCase()).join(", ")}` : x.waiting ? "Waiting for approval" : "All done. Send the request now."}</small></span><Link className={"btn sm" + (x.listed || x.waiting ? " ghost" : "")} href={`/admin/stores/${x.id}`}>{x.listed || x.waiting ? "Open" : "Continue"}</Link></article>;
  return <><div className="shead"><h1>Hello, {me.name.split(" ")[0]}</h1><div className="deskbtns"><Link className="btn ghost" href="/admin/leads">Leads</Link><Link className="btn" href="/admin/new">Start a shop</Link></div></div>
    {s && <><div className="stats"><div><b>{s.visits}</b>visits this month</div><div><b>{s.shops}</b>shops started</div><div><b>{s.paid}</b>shops that paid</div><div><b>{s.live}</b>approved</div><div><b>{rupees(s.cash)}</b>cash to hand in</div></div>{s.target > 0 && <div className="goal card"><span><b>{s.paid} of {s.target}</b> paid shops this month</span><div role="progressbar" aria-valuenow={s.paid} aria-valuemin={0} aria-valuemax={s.target} aria-label="Monthly target"><i style={{ width: pct + "%" }} /></div></div>}</>}
    {todo.length > 0 && <section><h1 className="h1">My shops not open yet</h1>{todo.map(shop)}</section>}
    <section><h1 className="h1">Visit or call today</h1>{due.map((l) => <article className="card req" key={l.id}><span className="grow"><b>{l.shop}</b> <span className={"pill " + LEAD[l.status][1]}>{LEAD[l.status][0]}</span><small>{[l.owner, l.corner ?? l.area, l.address].filter(Boolean).join(" · ")}</small>{l.last && <small>Last note: {l.last}</small>}</span>{l.phone && <a className="btn sm ghost" href={"tel:+91" + l.phone}>Call</a>}<VisitForm id={l.id} /><Link className="btn sm" href={`/admin/new?lead=${l.id}`}>Start shop</Link></article>)}{!due.length && <p className="lane0">Nothing is due today. Add new leads as you walk the market.</p>}</section>
    {mine.length > todo.length && <section><h1 className="h1">My approved shops</h1>{mine.filter((x) => x.listed).map(shop)}</section>}
    <section><h1 className="h1">Fees I recorded</h1>{fees.length ? <div className="tablewrap"><table><thead><tr><th>Receipt</th><th>Shop</th><th>Amount</th><th>Covers</th></tr></thead><tbody>{fees.map((f) => <tr key={f.id} className={f.voided_at ? "off" : ""}><td><Link href={`/receipt/${f.id}`}><b>{receiptNo(f.id)}</b></Link><small>{clock(f.created_at)}</small></td><td>{f.name}</td><td>{rupees(f.amount)}<small>{f.voided_at ? "Cancelled" : f.method === "cash" ? "Cash" : f.to_check ? "Online, office is checking" : "Online"}</small></td><td>{covers(f)}</td></tr>)}</tbody></table></div> : <p className="lane0">Receipts show here after you record a fee.</p>}</section></>;
}
