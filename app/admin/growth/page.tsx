import Link from "next/link";
import Act from "@/components/Act";
import { CornerForm, OpenStore, ResetPass, RunnerForm } from "@/components/Growth";
import { setApplication, setCornerLive } from "@/lib/actions";
import { CATEGORIES } from "@/lib/catalog";
import { all } from "@/lib/db";
import { CornerSpot } from "@/components/SavedSpots";
import { pinInfo } from "@/lib/pins";
import { mapConf } from "@/lib/services";
import { needStaff } from "@/lib/session";
const cat = (k: string) => CATEGORIES.find((c) => c.key === k)?.name ?? k;
export default async function Page() {
  await needStaff("admin");
  const apps = all<{ id: number; shop: string; owner: string; phone: string; cat: string; status: string; area: string; corner: string | null }>("SELECT a.*,c.name corner FROM applications a LEFT JOIN corners c ON c.id=a.corner_id ORDER BY a.status IN('approved','declined'),a.id DESC LIMIT 60");
  const wait = all<{ area: string; n: number }>("SELECT area,count(*) n FROM waitlist GROUP BY lower(area) ORDER BY n DESC LIMIT 20");
  const corners = all<{ id: number; name: string; city: string; status: string; pins: string; lat: number; lng: number; radius_m: number; runners: string | null }>("SELECT c.*,(SELECT group_concat(name,', ') FROM runners WHERE corner_id=c.id) runners FROM corners c ORDER BY id");
  const spots = all<{ id: number; corner_id: number; cat: string; store: string | null; sid: number | null; staff: number | null }>("SELECT p.id,p.corner_id,p.cat,s.name store,s.id sid,(SELECT id FROM staff WHERE role='store' AND ref_id=s.id) staff FROM spots p LEFT JOIN stores s ON s.id=p.store_id ORDER BY p.id");
  const runners = all<{ id: number; corner_id: number; name: string }>("SELECT f.id,r.corner_id,r.name FROM runners r JOIN staff f ON f.role='runner' AND f.ref_id=r.id");
  return <><section><div className="shead"><h1>Shop requests</h1><Link className="btn ghost sm" href="/pitch">Print pitch sheet</Link></div>{apps.map((a) => <article className="card req" key={a.id}><span className="grow"><b>{a.shop}</b><small>{cat(a.cat)} · {a.corner || a.area} · {a.owner}, {a.phone}</small></span>{a.status === "new" || a.status === "called" ? <>{a.status === "new" && <Act kind="ghost sm" run={setApplication.bind(null, a.id, "called")}>Mark called</Act>}<Act kind="ghost sm" confirm="Decline?" run={setApplication.bind(null, a.id, "declined")}>Decline</Act><OpenStore id={a.id} /></> : <span className={"pill " + (a.status === "approved" ? "delivered" : "")}>{a.status}</span>}</article>)}{!apps.length && <p className="lane0">Requests from the partner page show up here.</p>}</section>
    <div className="split"><section><h1 className="h1">Most wanted areas</h1><div className="card">{wait.map((w) => <div className="jobline" key={w.area}><span className="grow">{w.area}</span><b>{w.n}</b></div>)}{!wait.length && <p className="mute">No one is on the waitlist yet.</p>}</div></section><section><h1 className="h1">Plan a new Corner</h1><CornerForm conf={mapConf()} /></section></div>
    {corners.map((c) => { const l = spots.filter((s) => s.corner_id === c.id), taken = l.filter((s) => s.store).length; return <section key={c.id}><div className="shead"><h1>{c.name}, {c.city}</h1><CornerSpot id={c.id} name={c.name} at={{ lat: c.lat, lng: c.lng }} radius={c.radius_m} conf={mapConf()} />{c.status === "live" ? <span className="pill delivered">Live</span> : <Act confirm="Open to shoppers?" run={setCornerLive.bind(null, c.id)}>Open this Corner</Act>}</div><p className="mute">Pin {(JSON.parse(c.pins) as string[]).map((p) => { const i = pinInfo(p); return i ? `${p} (${i.places.slice(0, 4).join(", ")})` : p; }).join(", ")} · {taken} of {l.length} Spots taken{c.runners ? "" : " · No Runner yet"}</p><div className="spots">{l.map((s) => <div key={s.id} className={s.store ? "taken" : ""}><small>{cat(s.cat)}</small><b>{s.sid ? <Link href={`/admin/stores/${s.sid}`}>{s.store}</Link> : "Open Spot"}</b>{s.staff && <ResetPass id={s.staff} name={s.store!} />}</div>)}</div>{runners.filter((r) => r.corner_id === c.id).map((r) => <p key={r.id}><b>{r.name}</b> <ResetPass id={r.id} name={r.name} /></p>)}<RunnerForm cornerId={c.id} /></section>; })}</>;
}
