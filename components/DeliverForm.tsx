"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { runnerDeliver } from "@/lib/actions";
/** Shows the order's own QR, then asks how the money arrived, then the customer's code. */
export default function DeliverForm({ id, pay, total, paid, qr }: { id: number; pay: string; total: string; paid: boolean; qr: React.ReactNode }) {
  const [c, setC] = useState(""), [how, setHow] = useState(pay), [got, setGot] = useState(false), [ref, setRef] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), r = useRouter();
  return <form className="deliver" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { const x = await runnerDeliver(id, c, paid ? "" : how, ref); if (x.ok) r.refresh(); else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); }}>
    {paid ? <p className="note good">Already paid online. Collect nothing.</p> : <><p>Collect <b>{total}</b></p>
      <div className="seg" role="group" aria-label="How the customer pays">{[["upi", "UPI"], ["cash", "Cash"]].map(([k, n]) => <button type="button" key={k} aria-pressed={how === k} className={how === k ? "on" : ""} onClick={() => { setHow(k); setGot(false); }}>{n}</button>)}</div>
      {how === "upi" && (qr ? <><div className="qrbox">{qr}<small>The customer scans this. The amount fills in by itself.</small></div><input className="ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="UPI reference (optional)" aria-label="UPI reference" maxLength={40} /></> : <p className="note warn">The scanner isn&apos;t set up yet. Take cash, or call your Corner Manager.</p>)}
      <label className="tick"><input type="checkbox" checked={got} onChange={(e) => setGot(e.target.checked)} /><span>{how === "cash" ? `I have ${total} in cash` : `I saw ${total} marked successful on the customer's phone`}</span></label></>}
    <div><input inputMode="numeric" maxLength={4} value={c} onChange={(e) => setC(e.target.value.replace(/\D/g, ""))} placeholder="4-digit code" aria-label="4-digit delivery code" /><button className="btn" disabled={busy || c.length !== 4 || (!paid && !got)}>Delivered</button></div>{err && <p className="err" role="alert">{err}</p>}</form>;
}
