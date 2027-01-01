"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { runnerDeliver } from "@/lib/actions";
export default function DeliverForm({ id, pay, total }: { id: number; pay: string; total: string }) {
  const [c, setC] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), r = useRouter();
  return <form className="deliver" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { const x = await runnerDeliver(id, c); if (x.ok) r.refresh(); else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); }}><p>Collect <b>{total}</b> by {pay === "cash" ? "cash" : "UPI"}, then enter the customer&apos;s code.</p><div><input inputMode="numeric" maxLength={4} value={c} onChange={(e) => setC(e.target.value.replace(/\D/g, ""))} placeholder="Code" aria-label="4-digit delivery code" /><button className="btn" disabled={busy || c.length !== 4}>Delivered</button></div>{err && <p className="err" role="alert">{err}</p>}</form>;
}
