"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { addNote, giveLead, giveShop, logVisit, saveLead, startShop } from "@/lib/actions";
import type { Result } from "@/lib/types";
type Pick = { corners: { id: number; name: string; city: string }[]; cats: { key: string; name: string }[] };
function useSave() {
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), r = useRouter();
  const save = async (fn: () => Promise<Result>) => { setBusy(true); setErr(""); let ok = false; try { const x = await fn(); ok = x.ok; if (x.ok) r.refresh(); else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); return ok; };
  return { busy, save, err: err ? <p className="err full" role="alert">{err}</p> : null };
}
const Cats = ({ v, cats, set }: { v: string; cats: Pick["cats"]; set: (v: string) => void }) => <label>What they sell<select required value={v} onChange={(e) => set(e.target.value)}><option value="">Choose one</option>{cats.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</select></label>;
export function LeadForm({ corners, cats }: Pick) {
  const blank = { cornerId: corners[0]?.id ?? 0, area: "", shop: "", owner: "", phone: "", cat: "", address: "" }, [f, setF] = useState(blank), [open, setOpen] = useState(false), { err, busy, save } = useSave();
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  if (!open) return <button className="btn ghost" onClick={() => setOpen(true)}>Add a lead</button>;
  return <form className="card leadform" onSubmit={async (e) => { e.preventDefault(); if (await save(() => saveLead(f))) { setF({ ...blank, cornerId: f.cornerId, area: f.area }); setOpen(false); } }}><h2 className="full">New lead</h2>
    <label>Shop name<input autoFocus required maxLength={80} value={f.shop} onChange={up("shop")} /></label><Cats v={f.cat} cats={cats} set={(cat) => setF({ ...f, cat })} /><label>Owner name<input maxLength={60} value={f.owner} onChange={up("owner")} /></label><label>Mobile number<input inputMode="tel" value={f.phone} onChange={up("phone")} /></label>
    <label>Corner<select value={f.cornerId} onChange={(e) => setF({ ...f, cornerId: Number(e.target.value) })}>{corners.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.city}</option>)}<option value={0}>Another area</option></select></label>{!f.cornerId && <label>Which area?<input required value={f.area} onChange={up("area")} /></label>}<label>Shop number and street<input maxLength={200} value={f.address} onChange={up("address")} /></label>
    {err}<div className="stepsrow full"><button className="btn" disabled={busy}>{busy ? "Saving…" : "Save lead"}</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div></form>;
}
export function VisitForm({ id }: { id: number }) {
  const [open, setOpen] = useState(false), [f, setF] = useState({ status: "interested", note: "", date: "" }), { err, busy, save } = useSave();
  if (!open) return <button className="btn sm ghost" onClick={() => setOpen(true)}>Record a visit</button>;
  return <form className="visit" onSubmit={async (e) => { e.preventDefault(); if (await save(() => logVisit(id, f.status, f.note, f.status === "no" ? "" : f.date))) setOpen(false); }}>
    <label>How did it go?<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="interested">Interested</option><option value="later">Come back later</option><option value="no">Not interested</option></select></label>{f.status !== "no" && <label>Next visit<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>}<label className="grow">Note<input maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="What did they say?" /></label>{err}<button className="btn sm" disabled={busy}>Save</button><button type="button" className="btn sm ghost" onClick={() => setOpen(false)}>Cancel</button></form>;
}
/** Gives the shopkeeper's sign-in details, once, then opens the shop's setup page. */
export function StartShop({ corners, cats, lead }: Pick & { lead?: { id: number; cornerId: number; shop: string; owner: string; phone: string; cat: string; address: string } }) {
  const [f, setF] = useState({ cornerId: lead?.cornerId || corners[0]?.id || 0, shop: lead?.shop ?? "", owner: lead?.owner ?? "", phone: lead?.phone ?? "", cat: lead?.cat ?? "", address: lead?.address ?? "" }), [got, setGot] = useState<{ username: string; passcode: string; id: number } | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  if (got) return <section className="creds"><h2>{f.shop} has its account</h2><p>Write these down for the shopkeeper. The passcode shows only now.</p><span>Mobile number <b>{got.username}</b></span><span>Passcode <b>{got.passcode}</b></span><small>They sign in at {location.host}/login and can change the passcode there.</small><Link className="btn" href={`/admin/stores/${got.id}`}>Next: set up the shop</Link></section>;
  return <form className="card leadform" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { const r = await startShop({ ...f, leadId: lead?.id }); if (r.ok) setGot({ username: r.username, passcode: r.passcode, id: r.id! }); else setErr(r.error); } catch { setErr("No connection. Try again."); } setBusy(false); }}>
    <label>Shop name<input autoFocus required maxLength={80} value={f.shop} onChange={up("shop")} /></label><Cats v={f.cat} cats={cats} set={(cat) => setF({ ...f, cat })} /><label>Owner name<input required maxLength={60} value={f.owner} onChange={up("owner")} /></label><label>Owner&apos;s mobile number<input required inputMode="tel" value={f.phone} onChange={up("phone")} /></label>
    <label>Corner<select value={f.cornerId} onChange={(e) => setF({ ...f, cornerId: Number(e.target.value) })}>{corners.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.city}</option>)}</select></label><label>Shop number and street<input required minLength={5} maxLength={200} value={f.address} onChange={up("address")} /></label>{err && <p className="err full" role="alert">{err}</p>}<button className="btn full" disabled={busy || !corners.length}>{busy ? "Please wait…" : "Start this shop"}</button></form>;
}
export function NoteForm({ id }: { id: number }) {
  const [t, setT] = useState(""), { err, busy, save } = useSave();
  return <form className="swap" onSubmit={async (e) => { e.preventDefault(); if (await save(() => addNote(id, t))) setT(""); }}><input required value={t} maxLength={500} onChange={(e) => setT(e.target.value)} placeholder="Write a note for the team" aria-label="Note for the team" /><button className="btn sm ghost" disabled={busy}>Save note</button>{err}</form>;
}
export function Give({ kind, id, now, people }: { kind: "shop" | "lead"; id: number; now: number | null; people: { id: number; name: string }[] }) {
  const { err, busy, save } = useSave();
  return <label className="give">Looked after by<select disabled={busy} value={now ?? ""} onChange={(e) => save(() => (kind === "shop" ? giveShop : giveLead)(id, Number(e.target.value)))}>{!people.some((p) => p.id === now) && <option value={now ?? ""}>{now ? "The owner" : "Nobody yet"}</option>}{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>{err}</label>;
}
