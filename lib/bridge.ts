"use client";
import type { Spot } from "./geo";
/** How the website and the two phone apps talk. In a normal browser every call here quietly uses the browser's own feature. */
export type AppKind = "shopper" | "partner";
type Host = { ReactNativeWebView?: { postMessage: (s: string) => void } };
export const appKind = (): AppKind | null => (typeof window !== "undefined" && (window as unknown as Host).ReactNativeWebView ? ((navigator.userAgent.match(/NextCornerApp\/(shopper|partner)/)?.[1] as AppKind) ?? null) : null);
export const tell = (t: string, d: object = {}) => { if (appKind()) (window as unknown as Host).ReactNativeWebView!.postMessage(JSON.stringify({ t, ...d })); };
export const hear = (f: (d: { t: string } & Record<string, unknown>) => void) => { const h = (e: Event) => f((e as CustomEvent).detail); addEventListener("nc", h); return () => removeEventListener("nc", h); };
/** The phone's position, asked for once. */
export function whereAmI(): Promise<Spot> {
  return new Promise((ok, no) => {
    if (appKind()) {
      const stop = hear((d) => { if (d.t !== "here") return; stop(); clearTimeout(t); if (typeof d.lat === "number") ok({ lat: d.lat, lng: d.lng as number }); else no(new Error("denied")); });
      const t = setTimeout(() => { stop(); no(new Error("timeout")); }, 30000);
      tell("locate"); return;
    }
    if (!navigator.geolocation) return no(new Error("none"));
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), no, { timeout: 12000, enableHighAccuracy: true });
  });
}
