"use client";
import { useState } from "react";
import { applyForSpot, openMyShop } from "@/lib/actions";
import PlaceBox from "./PlaceBox";
type P = { corners: { id: number; name: string; city: string }[]; cats: { key: string; name: string }[] };
/** In one of our Corners this opens the shop's own account. Anywhere else it notes the shop's interest. */
export default function PartnerForm({ corners, cats }: P) {
  const [f, setF] = useState({ cornerId: corners[0]?.id ?? 0, area: "", shop: "", owner: "", phone: "", cat: "", passcode: "" }), [err, setErr] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: k === "cornerId" ? Number(e.target.value) : e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const r = f.cornerId ? await openMyShop(f) : await applyForSpot(f);
      if (!r.ok) setErr(r.error); else if (f.cornerId) { location.assign("/store"); return; } else setDone(true);
    } catch { setErr("Something went wrong. Please try again."); }
    setBusy(false);
  }
  if (done) return <div className="card pform"><h2>Thank you</h2><p>We are not in your area yet. We&apos;ve saved your details and will call you when we open there.</p></div>;
  return <form className="card pform" onSubmit={submit}><h2>{f.cornerId ? "Start setting up your shop" : "Tell us about your shop"}</h2>
    <label>Where is your shop?<select value={f.cornerId} onChange={up("cornerId")}>{corners.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.city}</option>)}<option value={0}>Somewhere else</option></select></label>
    {!f.cornerId && <label>Your area or pin code<PlaceBox required label="Your area or pin code" value={f.area} onText={(area) => setF({ ...f, area })} onPlace={(p) => setF({ ...f, area: `${p.place}, ${p.district}, ${p.state} ${p.pin}` })} placeholder="Sector 70 or 160071" /></label>}
    <label>What do you sell?<select required value={f.cat} onChange={up("cat")}><option value="">Choose one</option>{cats.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</select></label>
    <label>Shop name<input required value={f.shop} onChange={up("shop")} /></label><div className="two"><label>Your name<input required value={f.owner} onChange={up("owner")} autoComplete="name" /></label><label>Mobile number<input required inputMode="tel" value={f.phone} onChange={up("phone")} autoComplete="username" /></label></div>
    {f.cornerId > 0 && <label>Choose a passcode<input required type="password" minLength={8} maxLength={100} value={f.passcode} onChange={up("passcode")} autoComplete="new-password" /><small>8 characters or more. You sign in with your mobile number and this passcode.</small></label>}
    {err && <p className="err" role="alert">{err}</p>}<button className="btn wide" disabled={busy}>{busy ? "Please wait…" : f.cornerId ? "Start setup" : "Tell me when you open here"}</button></form>;
}
