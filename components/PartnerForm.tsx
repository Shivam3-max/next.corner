"use client";
import { useState } from "react";
import { applyForSpot } from "@/lib/actions";
import PlaceBox from "./PlaceBox";
type P = { corners: { id: number; name: string; city: string }[]; spots: { corner_id: number; cat: string; free: number }[]; cats: { key: string; name: string }[] };
export default function PartnerForm({ corners, spots, cats }: P) {
  const [f, setF] = useState({ cornerId: corners[0]?.id ?? 0, area: "", shop: "", owner: "", phone: "", cat: "" }), [err, setErr] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: k === "cornerId" ? Number(e.target.value) : e.target.value });
  const free = (k: string) => spots.find((s) => s.corner_id === f.cornerId && s.cat === k)?.free ?? 0;
  if (done) return <div className="card pform"><h2>Request received</h2><p>Your Corner Manager will call you to check your shop and set up your products.</p></div>;
  return <form className="card pform" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { const r = await applyForSpot(f); if (r.ok) setDone(true); else setErr(r.error); } catch { setErr("Something went wrong. Please try again."); } setBusy(false); }}><h2>Request your Spot</h2>
    <label>Where is your shop?<select value={f.cornerId} onChange={up("cornerId")}>{corners.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.city}</option>)}<option value={0}>Somewhere else</option></select></label>
    {!f.cornerId && <label>Your area or pin code<PlaceBox required label="Your area or pin code" value={f.area} onText={(area) => setF({ ...f, area })} onPlace={(p) => setF({ ...f, area: `${p.place}, ${p.district}, ${p.state} ${p.pin}` })} placeholder="Sector 70 or 160071" /></label>}
    <label>What do you sell?<select required value={f.cat} onChange={up("cat")}><option value="">Choose one</option>{cats.map((c) => <option key={c.key} value={c.key}>{c.name}{f.cornerId ? (free(c.key) ? "" : " (Spot taken, join the queue)") : ""}</option>)}</select></label>
    <label>Shop name<input required value={f.shop} onChange={up("shop")} /></label><div className="two"><label>Your name<input required value={f.owner} onChange={up("owner")} autoComplete="name" /></label><label>Mobile number<input required inputMode="tel" value={f.phone} onChange={up("phone")} autoComplete="tel-national" /></label></div>
    {err && <p className="err" role="alert">{err}</p>}<button className="btn wide" disabled={busy}>{busy ? "Sending…" : "Request my Spot"}</button></form>;
}
