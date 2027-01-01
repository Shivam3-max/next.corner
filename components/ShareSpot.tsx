"use client";
import { useEffect, useState } from "react";
import { runnerHere, trackerPass } from "@/lib/actions";
import { appKind, tell } from "@/lib/bridge";
import Icon from "./Icons";
/** While a Runner carries an order, shoppers see them on the map. It starts and stops by itself with the trip. */
export default function ShareSpot({ on }: { on: boolean }) {
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (appKind() === "partner") { if (on) trackerPass().then((token) => token && tell("track", { on: true, token }), () => {}); else tell("track", { on: false }); return; }
    if (!on || !navigator.geolocation) return;
    let last = 0;
    const id = navigator.geolocation.watchPosition((p) => { setBad(false); if (Date.now() - last < 8000) return; last = Date.now(); runnerHere(p.coords.latitude, p.coords.longitude).catch(() => {}); }, (e) => { if (e.code === 1) setBad(true); }, { enableHighAccuracy: true, maximumAge: 5000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [on]);
  if (!on) return null;
  return bad ? <p className="note warn">Turn on location for NextCorner so shoppers can see you coming.</p> : <p className="note live"><Icon n="target" s={17} />Your live location is shared until this trip ends.</p>;
}
