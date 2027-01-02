import Link from "next/link";
import Act from "@/components/Act";
import { Decide } from "@/components/Listing";
import { CornerForm, ResetPass, RunnerForm } from "@/components/Growth";
import { setApplication, setCornerLive } from "@/lib/actions";
import { CATEGORIES } from "@/lib/catalog";
import { all } from "@/lib/db";
import { hoursText } from "@/lib/hours";
import { shopStates } from "@/lib/shops";
import { CornerSpot } from "@/components/SavedSpots";
import { pinInfo } from "@/lib/pins";
import { printShops } from "@/lib/prints";
import { mapConf } from "@/lib/services";
import { needTeam, sideSql, viewOf } from "@/lib/session";
const cat = (k: string) => CATEGORIES.find((c) => c.key === k)?.name ?? k;
export default async function Page() {
  const me = await needTeam("shops", "approve", "corners"), v = await viewOf(me), d = v.demo, plans = me.can("corners"), every = plans && !d && !me.corners;
  const apps = !every ? [] : all<{ id: number; shop: string; owner: string; phone: string; cat: string; status: string; area: string; corner: string | null }>("SELECT a.*,c.name corner FROM applications a LEFT JOIN corners c ON c.id=a.corner_id ORDER BY a.status IN('approved','declined'),a.id DESC LIMIT 60");
  const wait = !every ? [] : all<{ area: string; n: number }>("SELECT area,count(*) n FROM waitlist GROUP BY lower(area) ORDER BY n DESC LIMIT 20");
  const corners = all<{ id: number; name: string; city: string; status: string; pins: string; lat: number; lng: number; radius_m: number; runners: string | null }>("SELECT c.*,(SELECT group_concat(name,', ') FROM runners WHERE corner_id=c.id) runners FROM corners c WHERE " + sideSql("c.id", v) + " ORDER BY id");
  const shops = shopStates().filter((s) => v.ids.has(s.corner_id));
  const runners = all<{ id: number; corner_id: number; name: string }>("SELECT f.id,r.corner_id,r.name FROM runners r JOIN staff f ON f.role='runner' AND f.ref_id=r.id");
  const waiting = shops.filter((s) => s.waiting), setting = shops.filter((s) => !s.listed && !s.waiting);
  const about = (s: (typeof shops)[number]) => `${cat(s.cat)} · ${s.corner}${s.owner ? ` · ${s.owner}` : ""}${s.phone ? `, ${s.phone}` : ""}`;
  const name = (s: (typeof shops)[number]) => <b><Link href={`/admin/stores/${s.id}`}>{s.name}</Link></b>;
  return <><section><div className="shead"><h1>Waiting for approval</h1><div className="deskbtns"><Link className="btn ghost sm" href="/pitch">Print pitch sheet</Link>{me.can("onboard") && !d && <Link className="btn sm" href="/admin/new">Start a shop</Link>}</div></div><p className="mute lead">These shops are set up and paid. Shoppers see them after you approve.</p>{waiting.map((s) => <article className="card req" key={s.id}><span className="grow">{name(s)}<small>{about(s)}</small><small>{s.items} product{s.items === 1 ? "" : "s"} · fee paid · {hoursText(s)}</small></span><Decide s={s} may={me.can("approve")} /></article>)}{!waiting.length && <p className="lane0">No shop is waiting.</p>}</section>
    <section><h1 className="h1">Setting up</h1><p className="mute lead">These shops have started. Call them if they are stuck.</p>{setting.map((s) => <article className="card req" key={s.id}><span className="grow">{name(s)}<small>{about(s)}</small><small>{s.left.length ? `Still to do: ${s.left.map((x) => x.title.toLowerCase()).join(", ")}` : "All done. They still have to send the request."}</small></span><span className="pill">{s.steps.length - s.left.length} of {s.steps.length}</span></article>)}{!setting.length && <p className="lane0">Shops that start at <Link href="/partner">the joining page</Link> show here.</p>}</section>
    {apps.length > 0 && <section><h1 className="h1">Shops in areas we don&apos;t cover yet</h1>{apps.map((a) => <article className="card req" key={a.id}><span className="grow"><b>{a.shop}</b><small>{cat(a.cat)} · {a.corner || a.area} · {a.owner}, {a.phone}</small></span>{a.status === "new" ? <Act kind="ghost sm" run={setApplication.bind(null, a.id, "called")}>Mark called</Act> : <span className="pill">{a.status}</span>}</article>)}</section>}
    {every && <div className="split"><section><h1 className="h1">Most wanted areas</h1><div className="card">{wait.map((w) => <div className="jobline" key={w.area}><span className="grow">{w.area}</span><b>{w.n}</b></div>)}{!wait.length && <p className="mute">No one is on the waitlist yet.</p>}</div></section><section><h1 className="h1">Plan a new Corner</h1><CornerForm conf={mapConf()} /></section></div>}
    {corners.map((c) => { const l = shops.filter((s) => s.corner_id === c.id), seen = l.filter((s) => s.shown).length; return <section key={c.id}><div className="shead"><h1>{c.name}, {c.city}</h1>{plans && <CornerSpot id={c.id} name={c.name} at={{ lat: c.lat, lng: c.lng }} radius={c.radius_m} conf={mapConf()} />}{c.status === "live" ? <span className="pill delivered">Live</span> : !plans ? <span className="pill">Not open yet</span> : <Act confirm="Open to shoppers?" run={setCornerLive.bind(null, c.id)}>Open this Corner</Act>}</div><p className="mute">{d ? "Demo pin code " : "Pin "}{(JSON.parse(c.pins) as string[]).map((p) => { const i = pinInfo(p); return i ? `${p} (${i.places.slice(0, 4).join(", ")})` : p; }).join(", ")} · {l.length} shop{l.length === 1 ? "" : "s"}, {seen} shown to shoppers{c.runners ? "" : " · No Runner yet"} · {printShops(c.id).length ? `Printing: ${printShops(c.id).map((s) => s.name).join(", ")}` : "No shop prints here yet"}</p><div className="spots">{l.map((s) => <div key={s.id} className="taken"><small>{cat(s.cat)}</small><b><Link href={`/admin/stores/${s.id}`}>{s.name}</Link></b><small className={s.shown ? "ok" : ""}>{s.state}</small>{s.staff && me.can("logins") && <ResetPass id={s.staff} name={s.name} />}</div>)}{!l.length && <p className="mute">No shops yet. They join from the joining page.</p>}</div>{runners.filter((r) => r.corner_id === c.id).map((r) => <p key={r.id}><b>{r.name}</b> {me.can("logins") && <ResetPass id={r.id} name={r.name} />}</p>)}{plans && <RunnerForm cornerId={c.id} />}</section>; })}</>;
}
