import Link from "next/link";
import { all } from "@/lib/db";
import { clock } from "@/lib/money";
import { needStaff } from "@/lib/session";
export const metadata = { title: "History" };
export default async function Page({ searchParams }: { searchParams: Promise<{ who?: string; q?: string; before?: string }> }) {
  await needStaff("admin");
  const s = await searchParams, who = Number(s.who) || null, q = (s.q ?? "").trim().slice(0, 40), before = Number(s.before) || null, size = 100;
  const l = all<{ id: number; at: number; who: string; what: string; store_id: number | null; shop: string | null; corner: string | null }>("SELECT a.*,t.name shop,c.name corner FROM activity a LEFT JOIN stores t ON t.id=a.store_id LEFT JOIN corners c ON c.id=a.corner_id WHERE (?1 IS NULL OR a.staff_id=?1) AND (?2='' OR instr(lower(a.what||' '||COALESCE(t.name,'')),lower(?2))) AND (?3 IS NULL OR a.id<?3) ORDER BY a.id DESC LIMIT ?4", who, q, before, size);
  const people = all<{ id: number; name: string }>("SELECT id,COALESCE(name,'Owner') name FROM staff WHERE role='admin' ORDER BY job IS NOT NULL,name"), link = (x: Record<string, string>) => "/admin/history?" + new URLSearchParams({ ...(who ? { who: String(who) } : {}), ...(q ? { q } : {}), ...x });
  return <><div className="shead"><h1>History</h1><form className="find">{who && <input type="hidden" name="who" value={who} />}<input name="q" defaultValue={q} placeholder="Shop, receipt or action" aria-label="Search history" /><button className="btn sm ghost">Find</button></form></div><p className="mute lead">Who did what, and when. Nobody can edit this, including you.</p>
    <nav className="chips wrapc"><Link className={who ? "" : "on"} href="/admin/history">Everyone</Link>{people.map((p) => <Link key={p.id} className={who === p.id ? "on" : ""} href={`/admin/history?who=${p.id}`}>{p.name}</Link>)}</nav>
    {l.length ? <div className="tablewrap"><table><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>{l.map((a) => <tr key={a.id}><td>{clock(a.at)}</td><td><b>{a.who}</b></td><td>{a.what}{a.shop && <small><Link href={`/admin/stores/${a.store_id}`}>{a.shop}</Link>{a.corner ? `, ${a.corner}` : ""}</small>}</td></tr>)}</tbody></table></div> : <p className="lane0">Nothing here yet.</p>}{l.length === size && <p><Link className="btn ghost sm" href={link({ before: String(l[l.length - 1].id) })}>Older</Link></p>}</>;
}
