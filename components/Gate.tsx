"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { findCorner, joinWaitlist, type Found } from "@/lib/actions";
import { whereAmI } from "@/lib/bridge";
import Icon from "./Icons";
import PlaceBox from "./PlaceBox";

export default function Gate({ onDone, autoFocus }: { onDone?: () => void; autoFocus?: boolean }) {
  const [q, setQ] = useState(""), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const [found, setFound] = useState<Found | null>(null), [phone, setPhone] = useState(""), [joined, setJoined] = useState(false);
  const router = useRouter();
  async function go(input: { q?: string; place?: string; lat?: number; lng?: number }) {
    setErr(""); setFound(null); setJoined(false); setBusy(input.q ? "q" : "gps");
    try {
      const f = await findCorner(input);
      if (f.state === "live") { onDone?.(); router.push("/"); router.refresh(); }
      else if (f.state === "bad") setErr("That pin code doesn't exist. Please check it.");
      else if (f.state === "none" && !f.area) setErr("We're not at your corner yet. Type your area or pin code, and we'll tell you when we open.");
      else setFound(f);
    } catch { setErr("Something went wrong. Please try again."); }
    setBusy("");
  }
  async function gps() {
    setBusy("gps"); setErr("");
    try { const p = await whereAmI(); await go(p); } catch { setBusy(""); setErr("We couldn't get your location. Type your area or pin code instead."); }
  }
  const area = found?.state === "none" ? found.area : found?.state === "soon" ? found.name : "";
  return (
    <div className="gate">
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) go({ q }); else setErr("Type your area or pin code."); }}>
        <Icon n="pin" />
        <PlaceBox value={q} onText={setQ} onPlace={(p) => go({ q: `${p.place} ${p.pin}`, place: p.place })} placeholder="Area or pin code" label="Area or pin code" autoFocus={autoFocus} />
        <button className="btn" disabled={!!busy}>{busy === "q" ? "Finding…" : "Find my Corner"}</button>
      </form>
      <button className="gps" onClick={gps} disabled={!!busy}><Icon n="target" s={18} />{busy === "gps" ? "Checking your location…" : "Use my current location"}</button>
      {err && <p className="err" role="alert">{err}</p>}
      {found && (joined ? <p className="good" role="status">You&apos;re on the list. We&apos;ll message you when {area} opens.</p> : (
        <form className="unlock" onSubmit={async (e) => { e.preventDefault(); const r = await joinWaitlist(area, phone); if (r.ok) setJoined(true); else setErr(r.error); }}>
          <b>{found.state === "soon" ? `${area} is opening soon` : "We're not at your corner yet"}</b>
          {found.state === "none" && <strong>{area}</strong>}
          <span>Leave your number to unlock it. The areas with the most requests open first.</span>
          <div><input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" aria-label="Mobile number" /><button className="btn">Unlock my Corner</button></div>
        </form>
      ))}
    </div>
  );
}
