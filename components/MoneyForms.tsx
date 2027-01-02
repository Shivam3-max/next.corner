"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { changeMyPasscode, paidStore, receiveCash, recordStoreFee, updateSettings } from "@/lib/actions";
import type { Result } from "@/lib/types";
import type { Settings } from "@/lib/settings";
function useSend() {
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(false), r = useRouter();
  const send = async (fn: () => Promise<Result>) => { setBusy(true); setErr(""); setDone(false); try { const x = await fn(); if (x.ok) { setDone(true); r.refresh(); } else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); };
  return { err, busy, done, send };
}
const Err = ({ e }: { e: string }) => e ? <em className="err" role="alert">{e}</em> : null;
/** One way of paying plus its reference number. Cash needs no reference. */
function PayBox({ ways, button, go }: { ways: [string, string][]; button: string; go: (how: string, ref: string) => Promise<Result> }) {
  const [how, setHow] = useState(ways[0][0]), [ref, setRef] = useState(""), { err, busy, send } = useSend();
  return <form className="paybox" onSubmit={(e) => { e.preventDefault(); send(() => go(how, ref)); }}>
    <select value={how} onChange={(e) => setHow(e.target.value)} aria-label="Paid by">{ways.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
    {how !== "cash" && <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Reference number" aria-label="Payment reference number" required minLength={4} maxLength={60} />}
    <button className="btn sm" disabled={busy}>{busy ? "…" : button}</button><Err e={err} /></form>;
}
export const PayStore = ({ id, amount }: { id: number; amount: number }) => <PayBox ways={[["upi", "UPI"], ["bank", "Bank transfer"], ["cash", "Cash"]]} button="Mark paid" go={(h, r) => paidStore(id, amount, h, r)} />;
export const TakeFee = ({ id }: { id: number }) => <PayBox ways={[["online", "Online"], ["cash", "Cash"]]} button="Record payment" go={(h, r) => recordStoreFee(id, h, r)} />;
export function TakeCash({ id, held }: { id: number; held: number }) {
  const [n, setN] = useState(String(held)), { err, busy, send } = useSend();
  return <form className="paybox" onSubmit={(e) => { e.preventDefault(); send(() => receiveCash(id, Number(n))); }}><input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} aria-label="Cash received in rupees" /><button className="btn sm" disabled={busy || !held}>Cash received</button><Err e={err} /></form>;
}
const LABELS: [keyof Settings, string, string][] = [["payee", "Name on the scanner", "RelyTask Solutions"], ["upi", "UPI ID that receives the money", "name@bank"], ["business", "Registered business name", "As on your PAN"], ["phone", "Support mobile number", "10 digits"], ["email", "Support email", ""], ["address", "Business address", ""]];
export function SettingsForm({ now }: { now: Settings }) {
  const [f, setF] = useState(now), { err, busy, done, send } = useSend();
  return <form className="card setform" onSubmit={(e) => { e.preventDefault(); send(() => updateSettings(f)); }}>{LABELS.map(([k, n, p]) => <label key={k}>{n}<input value={f[k]} placeholder={p} autoCapitalize="none" onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}<button className="btn" disabled={busy}>{busy ? "Saving…" : "Save details"}</button>{done && <p className="good" role="status">Saved.</p>}<Err e={err} /></form>;
}
export function MyPasscode({ least = 12, then }: { least?: number; then?: string }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), { err, busy, done, send } = useSend(), router = useRouter();
  return <form className="card setform" onSubmit={(e) => { e.preventDefault(); send(async () => { const r = await changeMyPasscode(a, b); if (r.ok) { if (then) router.push(then); setA(""); setB(""); } return r; }); }}><label>Current passcode<input type="password" autoComplete="current-password" required value={a} onChange={(e) => setA(e.target.value)} /></label><label>New passcode, {least} characters or more<input type="password" autoComplete="new-password" required minLength={least} value={b} onChange={(e) => setB(e.target.value)} /></label><button className="btn" disabled={busy}>Change my passcode</button>{done && <p className="good" role="status">Changed. Other devices are signed out.</p>}<Err e={err} /></form>;
}
