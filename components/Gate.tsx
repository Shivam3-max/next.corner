"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { findCorner, joinWaitlist, type Found } from "@/lib/actions";
import Icon from "./Icons";

export default function Gate({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const [q, setQ] = useState(""), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const [found, setFound] = useState<Found | null>(null), [phone, setPhone] = useState(""), [joined, setJoined] = useState(false);
  const router = useRouter();
  async function go(input: { q?: string; lat?: number; lng?: number }) {
    setErr(""); setFound(null); setJoined(false); setBusy(input.q ? "q" : "gps");
    try {
      const f = await findCorner(input);
      if (f.state === "live") { onDone?.(); router.push("/"); router.refresh(); } else setFound(f);
    } catch { setErr("Something went wrong. Please try again."); }
    setBusy("");
  }
  function gps() {
    if (!navigator.geolocation) return setErr("Your browser can't share location. Type your sector or pin code.");
    setBusy("gps"); setErr("");
    navigator.geolocation.getCurrentPosition((p) => go({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => { setBusy(""); setErr("We couldn't get your location. Type your sector or pin code instead."); }, { timeout: 10000 });
  }
  const area = found?.state === "none" ? found.area : found?.name ?? "";
  return (
    <div className="gate">
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) go({ q }); else setErr("Type your sector or pin code."); }}>
        <Icon n="pin" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sector or pin code" aria-label="Sector or pin code" autoFocus={autoFocus} />
        <button className="btn" disabled={!!busy}>{busy === "q" ? "Finding…" : "Find my Corner"}</button>
      </form>
      <button className="gps" onClick={gps} disabled={!!busy}><Icon n="target" s={18} />{busy === "gps" ? "Checking your location…" : "Use my current location"}</button>
      {err && <p className="err" role="alert">{err}</p>}
      {found && (joined ? <p className="good" role="status">You&apos;re on the list. We&apos;ll message you when {area} opens.</p> : (
        <form className="unlock" onSubmit={async (e) => { e.preventDefault(); const r = await joinWaitlist(area, phone); if (r.ok) setJoined(true); else setErr(r.error); }}>
          <b>{found.state === "soon" ? `${area} is opening soon` : "We're not at your corner yet"}</b>
          <span>Leave your number to unlock it. The areas with the most requests open first.</span>
          <div><input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" aria-label="Mobile number" /><button className="btn">Unlock my Corner</button></div>
        </form>
      ))}
    </div>
  );
}
