import { randomBytes } from "node:crypto";
import { all, get, run } from "./db";
import { spot, type Spot } from "./geo";
import { sha } from "./hash";

/** A Runner's position is used only while they carry an order, and only the latest point is kept. */
const FRESH = 3 * 60 * 1000;
export const onTrip = (runnerId: number) => !!get("SELECT 1 x FROM orders WHERE runner_id=? AND status IN('packing','on_the_way')", runnerId);
export function saveSpot(runnerId: number, lat: unknown, lng: unknown): boolean {
  if (!onTrip(runnerId)) { run("DELETE FROM runner_spots WHERE runner_id=?", runnerId); return false; }
  const p = spot(lat, lng);
  if (p) run("INSERT INTO runner_spots VALUES(?,?,?,?) ON CONFLICT(runner_id) DO UPDATE SET lat=excluded.lat,lng=excluded.lng,at=excluded.at", runnerId, p.lat, p.lng, Date.now());
  return true;
}
export const runnerSpot = (runnerId: number | null) => (runnerId ? get<Spot & { at: number }>("SELECT lat,lng,at FROM runner_spots WHERE runner_id=? AND at>?", runnerId, Date.now() - FRESH) ?? null : null);
export const runnersOut = (cornerId: number) => all<Spot & { name: string; runner_id: number }>("SELECT x.runner_id,x.lat,x.lng,r.name FROM runner_spots x JOIN runners r ON r.id=x.runner_id WHERE r.corner_id=? AND x.at>?", cornerId, Date.now() - FRESH);
/** The app keeps sending the position when the screen is off, where it has no sign-in cookie. This pass can do only that one thing. */
export function newTracker(runnerId: number) {
  const t = randomBytes(24).toString("hex");
  run("DELETE FROM trackers WHERE expires<? OR runner_id=?", Date.now(), runnerId);
  run("INSERT INTO trackers VALUES(?,?,?)", sha(t), runnerId, Date.now() + 12 * 36e5);
  return t;
}
export const trackerOf = (token: string) => get<{ runner_id: number }>("SELECT t.runner_id FROM trackers t JOIN staff s ON s.role='runner' AND s.ref_id=t.runner_id AND s.off=0 WHERE t.token=? AND t.expires>?", sha(token), Date.now())?.runner_id ?? null;
