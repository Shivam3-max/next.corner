"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveHours } from "@/lib/actions";
import { RULES } from "@/lib/config";
import { WEEK, hoursText, timeValue, type Hours } from "@/lib/hours";
/** A shop's opening hours and weekly off. Used by the shop and by Admin. */
export default function HoursForm({ storeId, now }: { storeId: number; now: Hours }) {
  const [f, setF] = useState({ opens: timeValue(now.opens ?? RULES.openHour * 60), closes: timeValue(now.closes ?? RULES.closeHour * 60), off: WEEK.map((w) => w.d).filter((d) => now.off_days?.includes(String(d))) });
  const [err, setErr] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false), r = useRouter();
  const put = (x: Partial<typeof f>) => { setF({ ...f, ...x }); setDone(false); };
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(""); setDone(false);
    try { const x = await saveHours(storeId, f); if (x.ok) { setDone(true); r.refresh(); } else setErr(x.error); } catch { setErr("No connection. Try again."); }
    setBusy(false);
  }
  return <form className="card hours" onSubmit={save}><h2>Opening hours</h2><p className="mute">Now: {hoursText(now)}. Outside these hours, shoppers can order for the next time you open.</p>
    <div className="two"><label>Opens at<input type="time" value={f.opens} onChange={(e) => put({ opens: e.target.value })} /></label><label>Closes at<input type="time" value={f.closes} onChange={(e) => put({ closes: e.target.value })} /></label></div>
    <div className="offdays" role="group" aria-label="Weekly off"><b>Weekly off</b>{WEEK.map((w) => { const on = f.off.includes(w.d); return <button type="button" key={w.d} aria-pressed={on} aria-label={`Closed on ${w.name}`} className={on ? "on" : ""} onClick={() => put({ off: on ? f.off.filter((d) => d !== w.d) : [...f.off, w.d] })}>{w.name.slice(0, 3)}</button>; })}</div>
    <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save hours"}</button>{done && <p className="good" role="status">Saved.</p>}{err && <p className="err" role="alert">{err}</p>}</form>;
}
