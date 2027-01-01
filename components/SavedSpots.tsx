"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { setCornerSpot, setStoreSpot } from "@/lib/actions";
import type { Spot } from "@/lib/geo";
import type { MapConf } from "@/lib/services";
import type { Result } from "@/lib/types";
import Icon from "./Icons";
import { Sheet } from "./Sheet";
import SpotPicker from "./SpotPicker";
const useSave = (close: () => void) => { const [err, setErr] = useState(""), r = useRouter(); return { err, save: async (x: Promise<Result>) => { try { const v = await x; if (v.ok) { close(); r.refresh(); } else setErr(v.error); } catch { setErr("No connection. Try again."); } } }; };
/** A shop's own door. Runners are guided to it, and shoppers see it on the map. */
export function StoreSpot({ id, at, near, conf }: { id: number; at: Spot | null; near: Spot; conf: MapConf }) {
  const [open, setOpen] = useState(false), { err, save } = useSave(() => setOpen(false));
  return <><div className={"spotline" + (at ? "" : " need")}><Icon n="pin" /><span className="grow"><b>{at ? "Shop location is set" : "Set your shop's location"}</b><small>{at ? "Runners are guided to this point" : "So Runners reach you without calling"}</small></span><button className={"btn sm" + (at ? " ghost" : "")} onClick={() => setOpen(true)}>{at ? "Change" : "Set it"}</button></div>
    {open && <Sheet title="Shop location" close={() => setOpen(false)}><SpotPicker conf={conf} start={at} near={near} button="Save this point" hint={conf ? "Move the map until the marker sits on your shop's door." : "Stand at your shop's door, then press the button."} onUse={(s) => save(setStoreSpot(id, s.lat, s.lng))} />{err && <p className="err" role="alert">{err}</p>}</Sheet>}</>;
}
export function CornerSpot({ id, name, at, radius, conf }: { id: number; name: string; at: Spot; radius: number; conf: MapConf }) {
  const [open, setOpen] = useState(false), [m, setM] = useState(radius), { err, save } = useSave(() => setOpen(false));
  return <><button className="btn ghost sm" onClick={() => setOpen(true)}><Icon n="pin" s={17} />Centre and size</button>
    {open && <Sheet title={name} close={() => setOpen(false)}><label className="range">Delivery area: {m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`} from the centre<input type="range" min={300} max={5000} step={100} value={m} onChange={(e) => setM(Number(e.target.value))} /></label>
      <SpotPicker conf={conf} start={at} near={at} radius={m} button="Save" hint={conf ? "Move the map to the middle of this Corner." : "Stand in the middle of this Corner, then press the button. It saves the size too."} onUse={(s) => save(setCornerSpot(id, s.lat, s.lng, m))} />{err && <p className="err" role="alert">{err}</p>}</Sheet>}</>;
}
