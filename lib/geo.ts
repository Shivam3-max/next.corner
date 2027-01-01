export type Spot = { lat: number; lng: number };
export const metres = (a: Spot, b: Spot) => {
  const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371000;
};
/** A real point inside India's box, or null. */
export const spot = (lat: unknown, lng: unknown): Spot | null => (typeof lat === "number" && typeof lng === "number" && lat > 6 && lat < 38 && lng > 68 && lng < 98 ? { lat, lng } : null);
/** How far from the centre a door may be. Wider than the Corner itself, because centre points and phone GPS are both a little off. */
export const reach = (radius: number) => radius * 1.5 + 300;
/** Roads are longer than a straight line, and a two-wheeler in a sector averages about 15 km/h. */
export const ridingMinutes = (m: number) => Math.max(1, Math.round((m * 1.35) / 250));
export const distance = (m: number) => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`);
/** Opens Google Maps with turn-by-turn directions. Free, and needs no key. */
export const directions = (to: Spot | string, via: Spot[] = []) => {
  const t = (s: Spot | string) => (typeof s === "string" ? s : `${s.lat},${s.lng}`), q = new URLSearchParams({ api: "1", destination: t(to), travelmode: "two-wheeler" });
  if (via.length) q.set("waypoints", via.slice(0, 8).map(t).join("|"));
  return "https://www.google.com/maps/dir/?" + q;
};
