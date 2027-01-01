"use client";
import { useState } from "react";
import type { Spot } from "@/lib/geo";
import type { MapConf } from "@/lib/services";
import Icon from "./Icons";
import { Sheet } from "./Sheet";
import SpotPicker from "./SpotPicker";
/** Optional at checkout. A point on the map saves the Runner a phone call. */
export default function DoorPoint({ conf, at, near, set }: { conf: MapConf; at: Spot | null; near: Spot; set: (s: Spot | null) => void }) {
  const [open, setOpen] = useState(false);
  return <><div className={"spotline" + (at ? " set" : "")}><Icon n={at ? "check" : "target"} /><span className="grow"><b>{at ? "Exact door point added" : "Add your exact door point"}</b><small>{at ? "Your Runner is guided straight to it" : "Optional. Your Runner finds you faster"}</small></span>{at && <button type="button" className="btn sm ghost" onClick={() => set(null)}>Remove</button>}<button type="button" className="btn sm ghost" onClick={() => setOpen(true)}>{at ? "Change" : "Add"}</button></div>
    {open && <Sheet title="Where is your door?" close={() => setOpen(false)}><SpotPicker conf={conf} start={at} near={near} button="Use this point" hint={conf ? "Move the map until the marker sits on your door." : "Press this when you are at your door."} onUse={(s) => { set(s); setOpen(false); }} /></Sheet>}</>;
}
