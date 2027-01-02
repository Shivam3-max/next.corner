import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { get, run } from "./db";
import { sha } from "./hash";
import type { Corner } from "./types";

const YEAR = 31536000;
export { sha };
export const cookieOpts = (maxAge: number) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1", path: "/", maxAge });

/** Shopper identity: an unguessable cookie. Only its hash is stored. */
export async function device(): Promise<string | null> {
  const t = (await cookies()).get("nc_shopper")?.value;
  return t ? sha(t) : null;
}
/** Website and app are separate devices. Once both confirm the same mobile number they share one identity, so the same orders show on each. */
const identity = (d: string) => get<{ customer: string }>("SELECT customer FROM links WHERE device=?", d)?.customer ?? d;
export async function shopper(): Promise<string | null> { const d = await device(); return d ? identity(d) : null; }
export async function ensureShopper(): Promise<string> {
  const jar = await cookies();
  let t = jar.get("nc_shopper")?.value;
  if (!t) { t = randomBytes(24).toString("hex"); jar.set("nc_shopper", t, cookieOpts(YEAR)); }
  return identity(sha(t));
}

export async function myCorner(): Promise<Corner | null> {
  const slug = (await cookies()).get("nc_corner")?.value;
  return (slug && get<Corner>("SELECT * FROM corners WHERE slug=? AND status='live'", slug)) || null;
}
export async function needCorner(): Promise<Corner> { return (await myCorner()) ?? redirect("/"); }

export type Role = "store" | "runner" | "admin";
export type Staff = { id: number; role: Role; ref_id: number; username: string };
export async function staff(role: Role): Promise<Staff | null> {
  const t = (await cookies()).get("nc_staff")?.value;
  if (!t) return null;
  return get<Staff>("SELECT s.id,s.role,s.ref_id,s.username FROM sessions x JOIN staff s ON s.id=x.staff_id WHERE x.token=? AND x.expires>? AND s.role=? AND s.off=0", sha(t), Date.now(), role) ?? null;
}
export async function needStaff(role: Role): Promise<Staff> { return (await staff(role)) ?? redirect("/login?for=" + role); }

/** Admin looks at real Corners or at the demo, never both. 1 while looking at the demo. */
export async function demoView(): Promise<0 | 1> { return (await cookies()).get("nc_demo")?.value === "1" && get("SELECT 1 x FROM corners WHERE demo=1") ? 1 : 0; }
/** SQL that keeps rows of the chosen side, given the column holding the Corner's ID. */
export const sideSql = (col: string, demo: 0 | 1) => `${col} IN (SELECT id FROM corners WHERE demo=${demo})`;

export async function startSession(staffId: number) {
  const t = randomBytes(32).toString("hex");
  run("DELETE FROM sessions WHERE expires<?", Date.now());
  run("INSERT INTO sessions VALUES(?,?,?)", sha(t), staffId, Date.now() + 14 * 864e5);
  (await cookies()).set("nc_staff", t, cookieOpts(14 * 86400));
}
