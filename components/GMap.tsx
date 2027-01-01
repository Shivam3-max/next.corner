"use client";
import { useEffect, useRef, useState } from "react";
import type { Spot } from "@/lib/geo";
import type { MapConf } from "@/lib/services";
export type MapPoint = Spot & { id: string; kind: "home" | "store" | "runner"; label: string };
type W = Window & { __ncMap?: () => void; gm_authFailure?: () => void };
let loading: Promise<void> | null = null;
function load(key: string) {
  return (loading ??= new Promise<void>((ok, no) => {
    const w = window as W, s = document.createElement("script");
    if (typeof google !== "undefined" && "importLibrary" in (google.maps ?? {})) return ok();
    w.__ncMap = () => ok(); s.async = true; s.onerror = () => { loading = null; s.remove(); no(new Error("offline")); };
    // region=IN shows India's borders the way Indian law requires.
    s.src = "https://maps.googleapis.com/maps/api/js?" + new URLSearchParams({ key, v: "weekly", loading: "async", libraries: "marker", region: "IN", language: "en", callback: "__ncMap" });
    document.head.append(s);
  }));
}
const ART = { home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', store: '<path d="M4 10v10h16V10M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/>', runner: '<path d="M5.500 19a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM18.500 19a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8 16.500h6l3-7h-3M6 11h5l2 5M17 9.500l1.500 4.500"/>' };
/** The marker is the corner O from our logo, its sharp corner touching the exact point. */
function pinFor(p: MapPoint) { const e = document.createElement("div"); e.className = "mpin k-" + p.kind; e.innerHTML = `<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ART[p.kind]}</svg></i>`; return e; }

export default function GMap({ conf, points = [], centre, radius, zoom = 16, onPick, label }: { conf: NonNullable<MapConf>; points?: MapPoint[]; centre: Spot; radius?: number; zoom?: number; onPick?: (s: Spot) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<google.maps.Map | null>(null), marks = useRef(new Map<string, google.maps.marker.AdvancedMarkerElement>()), ring = useRef<google.maps.Circle | null>(null), pick = useRef(onPick), moved = useRef(false);
  const [state, setState] = useState<"wait" | "ok" | "bad">("wait");
  pick.current = onPick;
  useEffect(() => {
    let live = true; const w = window as W, held = marks.current;
    w.gm_authFailure = () => setState("bad");
    const slow = setTimeout(() => live && setState((s) => (s === "wait" ? "bad" : s)), 15000);
    load(conf.key).then(async () => {
      const { Map: GoogleMap } = (await google.maps.importLibrary("maps")) as google.maps.MapsLibrary; await google.maps.importLibrary("marker");
      if (!live || !box.current) return;
      const m = new GoogleMap(box.current, { center: centre, zoom, maxZoom: 19, mapId: conf.id, colorScheme: (document.documentElement.dataset.theme === "dark" ? "DARK" : "LIGHT") as google.maps.ColorScheme, disableDefaultUI: true, zoomControl: true, gestureHandling: onPick ? "greedy" : "cooperative", clickableIcons: false });
      map.current = m;
      m.addListener("dragstart", () => { moved.current = true; });
      if (onPick) { m.addListener("idle", () => { const c = m.getCenter(); if (c) pick.current?.({ lat: c.lat(), lng: c.lng() }); }); m.addListener("click", (e: google.maps.MapMouseEvent) => e.latLng && m.panTo(e.latLng)); }
      setState("ok");
    }).catch(() => live && setState("bad"));
    return () => { live = false; clearTimeout(slow); held.clear(); map.current = null; ring.current = null; };
    // The map is made once. Later changes move its markers instead of drawing it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conf.key, conf.id]);
  const key = JSON.stringify(points);
  useEffect(() => {
    const m = map.current; if (state !== "ok" || !m) return;
    const list = JSON.parse(key) as MapPoint[], keep = new Set(list.map((p) => p.id)); let fresh = false;
    for (const [id, k] of marks.current) if (!keep.has(id)) { k.map = null; marks.current.delete(id); }
    for (const p of list) { const k = marks.current.get(p.id); if (k) k.position = p; else { marks.current.set(p.id, new google.maps.marker.AdvancedMarkerElement({ map: m, position: p, title: p.label, content: pinFor(p), zIndex: p.kind === "runner" ? 9 : 1 })); fresh = true; } }
    // Keep everything in view, unless the person has moved the map themselves.
    if (list.length > 1 && !onPick && (fresh || !moved.current)) { const b = new google.maps.LatLngBounds(); list.forEach((p) => b.extend(p)); m.fitBounds(b, 56); }
  }, [key, state, onPick]);
  useEffect(() => {
    const m = map.current; if (state !== "ok" || !m || !radius) return;
    ring.current ??= new google.maps.Circle({ map: m, clickable: false, strokeColor: "#2b3ff2", strokeWeight: 2, fillColor: "#2b3ff2", fillOpacity: 0.08 });
    ring.current.setCenter(centre); ring.current.setRadius(radius);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radius, centre.lat, centre.lng, state]);
  const at = useRef(centre);
  useEffect(() => { if (at.current.lat !== centre.lat || at.current.lng !== centre.lng) { at.current = centre; const c = map.current?.getCenter(); if (onPick && map.current && c && Math.hypot(c.lat() - centre.lat, c.lng() - centre.lng) > 1e-6) map.current.panTo(centre); } }, [centre, onPick]);
  return <div className={"gmap" + (onPick ? " picking" : "")} role="region" aria-label={label}><div ref={box} className="gcanvas" />{state === "wait" && <p>Opening the map…</p>}{state === "bad" && <p>The map didn&apos;t open. Everything else still works.</p>}{onPick && state === "ok" && <span className="aim mpin k-home" aria-hidden="true"><i /></span>}</div>;
}
