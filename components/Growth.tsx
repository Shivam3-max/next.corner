"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { addCorner, addRunner, openStore, resetPasscode } from "@/lib/actions";
type R = Awaited<ReturnType<typeof openStore>>;
const Shown = ({ r, close }: { r: R; close: () => void }) => r.ok ? <div className="creds" role="status"><small>Shown once. Write it down now.</small><span>Username <b>{r.username}</b></span><span>Passcode <b>{r.passcode}</b></span><button className="btn sm" onClick={close}>I&apos;ve saved it</button></div> : <p className="err" role="alert">{r.error}</p>;
export function OpenStore({ id }: { id: number }) {
  const [r, setR] = useState<R | null>(null), router = useRouter();
  if (r?.ok) return <dialog open className="credsdlg"><Shown r={r} close={() => { setR(null); router.refresh(); }} /></dialog>;
  return <><button className="btn sm" onClick={async () => setR(await openStore(id))}>Give this Spot</button>{r && <Shown r={r} close={() => setR(null)} />}</>;
}
export function RunnerForm({ cornerId }: { cornerId: number }) {
  const [r, setR] = useState<R | null>(null), [n, setN] = useState("");
  return <form className="swap" onSubmit={async (e) => { e.preventDefault(); const x = await addRunner(cornerId, n); setR(x); if (x.ok) setN(""); }}><input value={n} onChange={(e) => setN(e.target.value)} placeholder="New Runner's name" aria-label="New Runner's name" /><button className="btn sm ghost">Add Runner</button>{r && <Shown r={r} close={() => setR(null)} />}</form>;
}
export function CornerForm() {
  const [msg, setMsg] = useState(""), r = useRouter();
  return <form className="card addp" onSubmit={async (e) => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el), g = (k: string) => String(f.get(k) || ""); const x = await addCorner({ name: g("name"), city: g("city"), pin: g("pin"), lat: Number(g("lat")), lng: Number(g("lng")) }); setMsg(x.ok ? "Corner added. Fill its Spots next." : x.error); if (x.ok) { el.reset(); r.refresh(); } }}><label>Area<input name="name" required placeholder="Sector 35" /></label><label>City<input name="city" required placeholder="Chandigarh" /></label><label>Pin code<input name="pin" required inputMode="numeric" /></label><label>Latitude<input name="lat" required inputMode="decimal" placeholder="30.7250" /></label><label>Longitude<input name="lng" required inputMode="decimal" placeholder="76.7600" /></label><button className="btn">Add Corner</button>{msg && <p role="status">{msg}</p>}</form>;
}
export function ResetPass({ id, name }: { id: number; name: string }) {
  const [r, setR] = useState<R | null>(null), [sure, setSure] = useState(false);
  if (r) return <dialog open className="credsdlg"><Shown r={r} close={() => setR(null)} /></dialog>;
  return <button className="linkbtn" aria-label={`New passcode for ${name}`} onBlur={() => setSure(false)} onClick={async () => { if (!sure) return setSure(true); setSure(false); setR(await resetPasscode(id)); }}>{sure ? "Tap again to replace it" : "New passcode"}</button>;
}
