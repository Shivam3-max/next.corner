"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { addCorner, addRunner, openStore, resetPasscode } from "@/lib/actions";
import type { Spot } from "@/lib/geo";
import type { MapConf } from "@/lib/services";
import PlaceBox from "./PlaceBox";
import SpotPicker from "./SpotPicker";
type R = Awaited<ReturnType<typeof openStore>>;
const Shown = ({ r, close }: { r: R; close: () => void }) => r.ok ? <div className="creds" role="status"><small>Shown once. Write it down now.</small><span>Username <b>{r.username}</b></span><span>Passcode <b>{r.passcode}</b></span><button className="btn sm" onClick={close}>I&apos;ve saved it</button></div> : <p className="err" role="alert">{r.error}</p>;
export function OpenStore({ id }: { id: number }) {
  const [r, setR] = useState<R | null>(null), router = useRouter();
  if (r?.ok) return <dialog open className="credsdlg"><Shown r={r} close={() => { setR(null); router.refresh(); }} /></dialog>;
  return <><button className="btn sm" onClick={async () => setR(await openStore(id))}>Create shop login</button>{r && <Shown r={r} close={() => setR(null)} />}</>;
}
export function RunnerForm({ cornerId }: { cornerId: number }) {
  const [r, setR] = useState<R | null>(null), [n, setN] = useState("");
  return <form className="swap" onSubmit={async (e) => { e.preventDefault(); const x = await addRunner(cornerId, n); setR(x); if (x.ok) setN(""); }}><input value={n} onChange={(e) => setN(e.target.value)} placeholder="New Runner's name" aria-label="New Runner's name" /><button className="btn sm ghost">Add Runner</button>{r && <Shown r={r} close={() => setR(null)} />}</form>;
}
export function CornerForm({ conf }: { conf: MapConf }) {
  const [msg, setMsg] = useState(""), [pin, setPin] = useState(""), [f, setF] = useState({ name: "", city: "", code: "" }), [at, setAt] = useState<Spot | null>(null), [town, setTown] = useState<Spot>({ lat: 30.7333, lng: 76.7794 }), r = useRouter();
  return <form className="card addp" onSubmit={async (e) => { e.preventDefault(); if (!at) return setMsg("Set the centre point first."); const x = await addCorner({ name: f.name, city: f.city, pin: f.code || pin.replace(/\s/g, ""), lat: at.lat, lng: at.lng }); setMsg(x.ok ? "Corner added. Add its shops next." : x.error); if (x.ok) { setPin(""); setF({ name: "", city: "", code: "" }); setAt(null); r.refresh(); } }}>
    <label>Area or pin code<PlaceBox required label="Area or pin code" value={pin} onText={(t) => { setPin(t); if (f.code && !t.includes(f.code)) setF({ ...f, code: "" }); }} onPlace={(p) => { setF({ name: p.place, city: p.district, code: p.pin }); if (p.lat && p.lng) setTown({ lat: p.lat, lng: p.lng }); }} placeholder="Sector 35 or 160022" /></label>
    <label>Corner name<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Sector 35" /></label><label>City<input required value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="Chandigarh" /></label>
    <div className="full"><b>Centre point</b>{at && <small className="ok"> Set: {at.lat.toFixed(5)}, {at.lng.toFixed(5)}</small>}<SpotPicker key={town.lat + "," + town.lng} conf={conf} start={at} near={town} button="Use this point" hint={conf ? "Move the map to the middle of the area." : "Press the button in the middle of the area, or type the point below."} onUse={setAt} />
      {!conf && <div className="two"><label>Latitude<input inputMode="decimal" placeholder="30.7250" onChange={(e) => setAt({ lat: Number(e.target.value), lng: at?.lng ?? 0 })} /></label><label>Longitude<input inputMode="decimal" placeholder="76.7600" onChange={(e) => setAt({ lat: at?.lat ?? 0, lng: Number(e.target.value) })} /></label></div>}</div>
    <button className="btn">Add Corner</button>{msg && <p role="status">{msg}</p>}</form>;
}
export function ResetPass({ id, name }: { id: number; name: string }) {
  const [r, setR] = useState<R | null>(null), [sure, setSure] = useState(false);
  if (r) return <dialog open className="credsdlg"><Shown r={r} close={() => setR(null)} /></dialog>;
  return <button className="linkbtn" aria-label={`New passcode for ${name}`} onBlur={() => setSure(false)} onClick={async () => { if (!sure) return setSure(true); setSure(false); setR(await resetPasscode(id)); }}>{sure ? "Tap again to replace it" : "New passcode"}</button>;
}
