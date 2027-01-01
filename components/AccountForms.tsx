"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { confirmCode, deleteMe, requestCode, signOutShopper } from "@/lib/actions";
export function SignIn() {
  const [phone, setPhone] = useState(""), [code, setCode] = useState(""), [sent, setSent] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false), r = useRouter();
  return <form className="signin" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr("");
    try { if (!sent) { const x = await requestCode(phone, true); if (x.ok) setSent(true); else setErr(x.error); } else { const x = await confirmCode(phone, code, true); if (x.ok) r.refresh(); else setErr(x.error); } } catch { setErr("No connection. Try again."); } setBusy(false); }}>
    <p className="mute">See the same orders on the website and in the app.</p>
    <label>Mobile number<input required inputMode="tel" autoComplete="tel-national" value={phone} onChange={(e) => { setPhone(e.target.value); setSent(false); setCode(""); }} /></label>
    {sent && <label>6-digit code sent to your phone<input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>}
    {err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy}>{busy ? "Please wait…" : sent ? "Sign in" : "Send me a code"}</button></form>;
}
export const SignOut = () => { const r = useRouter(); return <button className="btn ghost sm" onClick={async () => { await signOutShopper(sessionStorage.getItem("nc_push") ?? undefined); r.push("/account"); r.refresh(); }}>Sign out</button>; };
export function DeleteMe() {
  const [sure, setSure] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  if (done) return <p className="good" role="status">Your details are deleted.</p>;
  return <>{sure ? <><p>This removes your name, number, addresses, messages and order history. It can&apos;t be undone.</p><div className="stepsrow"><button className="btn ghost" onClick={() => setSure(false)}>Keep my details</button><button className="btn danger" disabled={busy} onClick={async () => { setBusy(true); setErr(""); try { const x = await deleteMe(); if (x.ok) { for (const k of Object.keys(localStorage)) if (k.startsWith("nc_") && k !== "nc_theme") localStorage.removeItem(k); setDone(true); } else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); }}>{busy ? "Deleting…" : "Delete for good"}</button></div></> : <button className="btn ghost" onClick={() => setSure(true)}>Delete my details</button>}{err && <p className="err" role="alert">{err}</p>}</>;
}
