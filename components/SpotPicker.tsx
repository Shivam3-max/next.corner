"use client";
import { useState } from "react";
import { whereAmI } from "@/lib/bridge";
import type { Spot } from "@/lib/geo";
import type { MapConf } from "@/lib/services";
import GMap from "./GMap";
import Icon from "./Icons";
/** Choose one exact point: by standing there, or by moving the map. */
export default function SpotPicker({ conf, start, near, onUse, button, hint, radius }: { conf: MapConf; start: Spot | null; near: Spot; onUse: (s: Spot) => void | Promise<void>; button: string; hint: string; radius?: number }) {
  const [at, setAt] = useState<Spot>(start ?? near), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const gps = async () => { setBusy(true); setErr(""); try { const p = await whereAmI(); setAt(p); if (!conf) await onUse(p); } catch { setErr("We couldn't get your location. Allow location for NextCorner and try again."); } setBusy(false); };
  return <div className="spotpick"><p className="mute">{hint}</p>
    {conf && <GMap conf={conf} centre={at} radius={radius} onPick={setAt} zoom={radius ? 14 : 17} label="Move the map to choose a point" />}
    <div className="stepsrow"><button type="button" className={"btn" + (conf ? " ghost" : "")} disabled={busy} onClick={gps}><Icon n="target" s={18} />{busy ? "Finding you…" : conf ? "Go to where I am" : "Use where I am now"}</button>{conf && <button type="button" className="btn" disabled={busy} onClick={async () => { setBusy(true); await onUse(at); setBusy(false); }}>{button}</button>}</div>{err && <p className="err" role="alert">{err}</p>}</div>;
}
