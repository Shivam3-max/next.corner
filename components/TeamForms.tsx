"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { makeMember, makeStarterTeam, newMemberPasscode, saveMember, takeFromTeam } from "@/lib/actions";
import type { Login, MemberInput } from "@/lib/staffing";
import { JOBS, PERMS, PERM_KEYS, type Job, type Perm } from "@/lib/team";
import { Sheet } from "./Sheet";

const safe = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** A page with one card for each person. It is made on this computer and never sent anywhere. */
function download(logins: Login[]) {
  const url = location.origin + "/login?for=admin", date = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>NextCorner team logins</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:720px;margin:32px auto;padding:0 18px;color:#171b3a}h1{margin:0}section{border:1px solid #cdd1e2;border-radius:14px;padding:16px 20px;margin:16px 0;break-inside:avoid}h2{margin:0;font-size:19px}dl{display:grid;grid-template-columns:110px 1fr;gap:4px 12px;margin:10px 0 0}dt{color:#5d6382}dd{margin:0;font-weight:700;font-family:ui-monospace,monospace;font-size:17px}</style><h1>NextCorner team logins</h1><p>Made on ${safe(date)}. Give each person only their own card. Delete this file once everyone has signed in.</p>${logins.map((l) => `<section><h2>${safe(l.name)}${l.job && l.job !== l.name ? `, ${safe(l.job)}` : ""}</h2><dl><dt>Sign in at</dt><dd>${safe(url)}</dd><dt>Username</dt><dd>${safe(l.username)}</dd><dt>Passcode</dt><dd>${safe(l.passcode)}</dd></dl><p>Choose Team, then sign in. You will pick your own passcode the first time.</p></section>`).join("")}</html>`;
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([page], { type: "text/html" })); a.download = logins.length === 1 ? `nextcorner-login-${logins[0].username}.html` : "nextcorner-team-logins.html"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function Made({ logins, close }: { logins: Login[]; close: () => void }) {
  const [saved, setSaved] = useState(false);
  return <Sheet title={logins.length === 1 ? "Login ready" : `${logins.length} logins ready`} close={close}><p className="note warn">These passcodes show only now. Download the file before you close this.</p><div className="madelist">{logins.map((l) => <div key={l.username}><b>{l.name}</b><span>Username <b>{l.username}</b></span><span>Passcode <b>{l.passcode}</b></span></div>)}</div><div className="stepsrow"><button className="btn" onClick={() => { download(logins); setSaved(true); }}>Download the file</button><button className={"btn" + (saved ? "" : " ghost")} onClick={close}>{saved ? "Done" : "Close"}</button></div></Sheet>;
}
type Out = Awaited<ReturnType<typeof makeMember>>;
function useMake() {
  const [logins, setLogins] = useState<Login[] | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), r = useRouter();
  const make = async (fn: () => Promise<Out>) => { setBusy(true); setErr(""); let ok = false; try { const x = await fn(); if (x.ok) { setLogins(x.logins); ok = true; } else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); return ok; };
  return { err, busy, make, shown: logins && <Made logins={logins} close={() => { setLogins(null); r.refresh(); }} /> };
}
/** Always on the page, so the passcodes stay on screen when the list behind them fills up. */
export function StarterTeam({ show }: { show: boolean }) {
  const { err, busy, make, shown } = useMake();
  return <>{shown}{show && <section className="card starter"><div><h2>Make your first team in one tap</h2><p className="mute">Six logins: 1 Corner Manager, 2 Field marketing, 1 Accounts, 1 Customer support and 1 Catalogue. You download a file with every username and passcode, and put in real names later.</p></div><button className="btn" disabled={busy} onClick={() => make(makeStarterTeam)}>{busy ? "Making…" : "Make 6 logins"}</button>{err && <p className="err" role="alert">{err}</p>}</section>}</>;
}
export function NewPass({ id }: { id: number }) {
  const { err, busy, make, shown } = useMake(), [sure, setSure] = useState(false);
  return <><button className="linkbtn" disabled={busy} onBlur={() => setSure(false)} onClick={() => { if (!sure) return setSure(true); setSure(false); make(() => newMemberPasscode(id)); }}>{sure ? "Tap again to replace it" : "New passcode"}</button>{err && <em className="err" role="alert">{err}</em>}{shown}</>;
}
const EMPTY: MemberInput = { name: "", phone: "", job: "field", perms: [...JOBS.field.perms], corners: null, target: 15 };
/** Choosing a job ticks its usual permissions. Each one can still be changed for this person. */
export function MemberForm({ id, now = EMPTY, corners, label }: { id?: number; now?: MemberInput; corners: { id: number; name: string }[]; label: string }) {
  const [open, setOpen] = useState(false), [f, setF] = useState(now), [err, setErr] = useState(""), m = useMake(), r = useRouter();
  const flip = (p: Perm) => setF({ ...f, perms: f.perms.includes(p) ? f.perms.filter((x) => x !== p) : [...f.perms, p] });
  async function send(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!id) { if (await m.make(() => makeMember(f))) { setOpen(false); setF(EMPTY); } return; }
    try { const x = await saveMember(id, f); if (x.ok) { setOpen(false); r.refresh(); } else setErr(x.error); } catch { setErr("No connection. Try again."); }
  }
  return <><button className={id ? "linkbtn" : "btn"} onClick={() => { setF(now); setOpen(true); }}>{label}</button>{m.shown}
    {open && <Sheet title={id ? `Change ${now.name}` : "Add a team member"} close={() => setOpen(false)}><form className="easyform" onSubmit={send}>
      <div className="two"><label>Name<input data-first required minLength={2} maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label><label>Mobile number<input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label></div>
      <label>Job<select value={f.job} onChange={(e) => { const j = e.target.value as Job; setF({ ...f, job: j, perms: [...JOBS[j].perms], target: j === "field" ? f.target || 15 : 0 }); }}>{Object.entries(JOBS).map(([k, j]) => <option key={k} value={k}>{j.name}</option>)}</select><small className="mute">{JOBS[f.job as Job].about}</small></label>
      <fieldset className="ticks"><legend>What they can do</legend>{PERM_KEYS.map((p) => <label key={p}><input type="checkbox" checked={f.perms.includes(p)} onChange={() => flip(p)} /><span><b>{PERMS[p][0]}</b><small>{PERMS[p][1]}</small></span></label>)}</fieldset>
      <fieldset className="ticks"><legend>Where they work</legend><label><input type="checkbox" checked={f.corners === null} onChange={() => setF({ ...f, corners: f.corners === null ? [] : null })} /><span><b>Every Corner</b><small>New ones too</small></span></label>{f.corners !== null && corners.map((c) => <label key={c.id}><input type="checkbox" checked={f.corners!.includes(c.id)} onChange={() => setF({ ...f, corners: f.corners!.includes(c.id) ? f.corners!.filter((x) => x !== c.id) : [...f.corners!, c.id] })} /><span><b>{c.name}</b></span></label>)}</fieldset>
      {f.perms.includes("onboard") && <label>Monthly target, shops that pay<input inputMode="numeric" value={String(f.target)} onChange={(e) => setF({ ...f, target: Number(e.target.value.replace(/\D/g, "")) })} /></label>}
      {(err || m.err) && <p className="err" role="alert">{err || m.err}</p>}<button className="btn wide" disabled={m.busy}>{m.busy ? "Saving…" : id ? "Save" : "Make the login"}</button></form></Sheet>}</>;
}
export function TakeTeamCash({ id, held }: { id: number; held: number }) {
  const [n, setN] = useState(String(held)), [err, setErr] = useState(""), [busy, setBusy] = useState(false), r = useRouter();
  return <form className="paybox" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { const x = await takeFromTeam(id, Number(n)); if (x.ok) r.refresh(); else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); }}><input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} aria-label="Cash received in rupees" /><button className="btn sm" disabled={busy || held < 1}>Cash received</button>{err && <em className="err" role="alert">{err}</em>}</form>;
}
