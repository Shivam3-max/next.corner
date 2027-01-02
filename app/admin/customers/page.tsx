import Link from "next/link";
import { rupees } from "@/lib/config";
import { day } from "@/lib/money";
import { customers, GROUPS, type Group } from "@/lib/reports";
import { needTeam, viewOf } from "@/lib/session";
export const metadata = { title: "Customers" };
export default async function Page({ searchParams }: { searchParams: Promise<{ group?: string; q?: string }> }) {
  const me = await needTeam("customers"), v = await viewOf(me), { group = "", q = "" } = await searchParams, l = customers(v.ids), f = q.trim().toLowerCase(), show = l.filter((c) => (!group || c.key === group) && (!f || (c.name + " " + c.phone).toLowerCase().includes(f)));
  const about: Record<Group, string> = { new: "First order in the last 30 days", regular: "3 orders or more", quiet: "No order for 30 days. Worth a call or an offer", once: "1 or 2 orders, still recent" };
  return <><div className="shead"><h1>Customers</h1><form className="find"><input name="q" defaultValue={q} placeholder="Name or mobile" aria-label="Find a customer" /><button className="btn sm ghost">Find</button></form></div><p className="mute lead">One line for each mobile number with a delivered order.{group && group in about ? ` ${GROUPS[group as Group]}: ${about[group as Group].toLowerCase()}.` : ""}</p>
    <div className="stats">{(Object.keys(GROUPS) as Group[]).map((k) => <Link key={k} href={`/admin/customers?group=${k}`}><b>{l.filter((c) => c.key === k).length}</b>{GROUPS[k]}</Link>)}</div>
    <nav className="chips wrapc"><Link className={group ? "" : "on"} href="/admin/customers">All · {l.length}</Link>{(Object.keys(GROUPS) as Group[]).map((k) => <Link key={k} className={group === k ? "on" : ""} href={`/admin/customers?group=${k}`}>{GROUPS[k]}</Link>)}{me.can("export") && <a href="/admin/download/customers" download>Download</a>}</nav>
    {show.length ? <div className="tablewrap"><table><thead><tr><th>Customer</th><th>Group</th><th>Orders</th><th>Spent</th><th>Last order</th></tr></thead><tbody>{show.slice(0, 200).map((c) => <tr key={c.phone}><td><b>{c.name}</b><small><a href={"tel:+91" + c.phone}>{c.phone}</a> · {c.corner}</small></td><td><span className={"pill " + (c.key === "regular" ? "delivered" : c.key === "quiet" ? "new" : "")}>{c.group}</span></td><td>{c.orders}</td><td>{rupees(c.spent)}</td><td>{day(c.last)}</td></tr>)}</tbody></table></div> : <p className="lane0">No customers here yet.</p>}{show.length > 200 && <p className="mute">Showing the latest 200 of {show.length}. Use Find to narrow it.</p>}</>;
}
