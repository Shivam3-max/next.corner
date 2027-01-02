import Link from "next/link";
import Act from "@/components/Act";
import { CornerForm, OpenStore, ResetPass, RunnerForm } from "@/components/Growth";
import { setApplication, setCornerLive, setListed } from "@/lib/actions";
import { CATEGORIES } from "@/lib/catalog";
import { all } from "@/lib/db";
import { hoursText } from "@/lib/hours";
import { shopStates } from "@/lib/shops";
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
  const shops = shopStates();
  const runners = all<{ id: number; corner_id: number; name: string }>("SELECT f.id,r.corner_id,r.name FROM runners r JOIN staff f ON f.role='runner' AND f.ref_id=r.id");
  const waiting = shops.filter((s) => !s.listed);
  return <><section><h1 className="h1">Waiting for your approval</h1><p className="mute lead">Shoppers see a shop only after you approve it here.</p>{waiting.map((s) => <article className="card req" key={s.id}><span className="grow"><b><Link href={`/admin/stores/${s.id}`}>{s.name}</Link></b><small>{cat(s.cat)} · {s.corner} · {s.items} product{s.items === 1 ? "" : "s"} · {s.fee === "never" ? "First fee not paid" : "Fee paid"} · {hoursText(s)}</small></span><Act kind="sm" confirm="Show it to shoppers?" run={setListed.bind(null, s.id, true)}>Approve and list</Act></article>)}{!waiting.length && <p className="lane0">No shop is waiting.</p>}</section>
    <section><div className="shead"><h1>Shop requests</h1><Link className="btn ghost sm" href="/pitch">Print pitch sheet</Link></div>{apps.map((a) => <article className="card req" key={a.id}><span className="grow"><b>{a.shop}</b><small>{cat(a.cat)} · {a.corner || a.area} · {a.owner}, {a.phone}</small></span>{a.status === "new" || a.status === "called" ? <>{a.status === "new" && <Act kind="ghost sm" run={setApplication.bind(null, a.id, "called")}>Mark called</Act>}<Act kind="ghost sm" confirm="Decline?" run={setApplication.bind(null, a.id, "declined")}>Decline</Act><OpenStore id={a.id} /></> : <span className={"pill " + (a.status === "approved" ? "delivered" : "")}>{a.status}</span>}</article>)}{!apps.length && <p className="lane0">Requests from the partner page show up here.</p>}</section>
    <div className="split"><section><h1 className="h1">Most wanted areas</h1><div className="card">{wait.map((w) => <div className="jobline" key={w.area}><span className="grow">{w.area}</span><b>{w.n}</b></div>)}{!wait.length && <p className="mute">No one is on the waitlist yet.</p>}</div></section><section><h1 className="h1">Plan a new Corner</h1><CornerForm conf={mapConf()} /></section></div>
    {corners.map((c) => { const l = shops.filter((s) => s.corner_id === c.id), seen = l.filter((s) => s.shown).length; return <section key={c.id}><div className="shead"><h1>{c.name}, {c.city}</h1><CornerSpot id={c.id} name={c.name} at={{ lat: c.lat, lng: c.lng }} radius={c.radius_m} conf={mapConf()} />{c.status === "live" ? <span className="pill delivered">Live</span> : <Act confirm="Open to shoppers?" run={setCornerLive.bind(null, c.id)}>Open this Corner</Act>}</div><p className="mute">Pin {(JSON.parse(c.pins) as string[]).map((p) => { const i = pinInfo(p); return i ? `${p} (${i.places.slice(0, 4).join(", ")})` : p; }).join(", ")} · {l.length} shop{l.length === 1 ? "" : "s"}, {seen} shown to shoppers{c.runners ? "" : " · No Runner yet"}</p><div className="spots">{l.map((s) => <div key={s.id} className="taken"><small>{cat(s.cat)}</small><b><Link href={`/admin/stores/${s.id}`}>{s.name}</Link></b><small className={s.shown ? "ok" : ""}>{s.state}</small>{s.staff && <ResetPass id={s.staff} name={s.name} />}</div>)}{!l.length && <p className="mute">No shops yet. They join from the requests above.</p>}</div>{runners.filter((r) => r.corner_id === c.id).map((r) => <p key={r.id}><b>{r.name}</b> <ResetPass id={r.id} name={r.name} /></p>)}<RunnerForm cornerId={c.id} /></section>; })}</>;
}
