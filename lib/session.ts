import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { all, get, run } from "./db";
import { sha } from "./hash";
import { homeOf, meOf, type Me, type Perm, type TeamRow } from "./team";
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
  return get<Staff>("SELECT s.id,s.role,s.ref_id,s.username FROM sessions x JOIN staff s ON s.id=x.staff_id WHERE x.token=? AND x.expires>? AND s.role=? AND s.off=0 AND (s.role<>'admin' OR s.job IS NULL)", sha(t), Date.now(), role) ?? null;
}
export async function needStaff(role: Role): Promise<Staff> { return (await staff(role)) ?? redirect("/login?for=" + role); }

/** Anyone signed in, whatever they do here. Used for changing your own passcode. */
export async function anyStaff() {
  const t = (await cookies()).get("nc_staff")?.value;
  return (t && get<TeamRow & { role: Role }>("SELECT s.* FROM sessions x JOIN staff s ON s.id=x.staff_id WHERE x.token=? AND x.expires>? AND s.off=0", sha(t), Date.now())) || null;
}
/** The owner or a team member. Read fresh every time, so a changed permission works at once. */
export async function member(): Promise<Me | null> { const s = await anyStaff(); return s && s.role === "admin" ? meOf(s) : null; }
/** Lets someone in only with the permission named. Without a name, any team member may enter. */
export async function needTeam(...perms: Perm[]): Promise<Me> {
  const me = (await member()) ?? redirect("/login?for=admin");
  if (me.mustChange) redirect("/passcode");
  if (perms.length && !perms.some(me.can)) redirect(homeOf(me));
  return me;
}
/** True when this Corner is theirs. Only the owner touches the demo. */
export const reaches = (me: Me, corner: number | null) => me.owner || (me.inCorner(corner) && !get("SELECT 1 x FROM corners WHERE id=? AND demo=1", corner));
/** A shop they may open: any in their Corners, or only the ones they brought in. */
export const opensShop = (me: Me, s: { corner_id: number; created_by: number | null }) => reaches(me, s.corner_id) && (me.can("shops") || me.can("approve") || (me.can("onboard") && s.created_by === me.id));
export const editsShop = (me: Me, s: { corner_id: number; created_by: number | null }) => opensShop(me, s) && (me.can("shops") || s.created_by === me.id);
/** Payment details are where money goes, so after approval only people who handle money change them. */
export const editsPayTo = (me: Me, s: { corner_id: number; created_by: number | null; listed: number }) => reaches(me, s.corner_id) && (me.can("money") || (!s.listed && editsShop(me, s)));
/** Who may record this shop's fee. */
export const takesFee = (me: Me, s: { corner_id: number; created_by: number | null }) => reaches(me, s.corner_id) && (me.can("fees") || (me.can("onboard") && s.created_by === me.id));
/** The Corners on screen: the demo or the real ones, and for a team member only their own. */
export type View = { demo: 0 | 1; ids: Set<number> };
export async function viewOf(me: Me): Promise<View> {
  const demo = me.owner ? await demoView() : 0;
  return { demo, ids: new Set(all<{ id: number }>("SELECT id FROM corners WHERE demo=?", demo).map((c) => c.id).filter((id) => me.inCorner(id))) };
}

/** The owner looks at real Corners or at the demo, never both. 1 while looking at the demo. */
async function demoView(): Promise<0 | 1> { return (await cookies()).get("nc_demo")?.value === "1" && get("SELECT 1 x FROM corners WHERE demo=1") ? 1 : 0; }
/** SQL that keeps only rows of the Corners on screen, given the column holding the Corner's ID. */
export const sideSql = (col: string, v: View) => `${col} IN (${[...v.ids].join(",") || "-1"})`;

export async function startSession(staffId: number) {
  const t = randomBytes(32).toString("hex");
  run("DELETE FROM sessions WHERE expires<?", Date.now());
  run("INSERT INTO sessions VALUES(?,?,?)", sha(t), staffId, Date.now() + 14 * 864e5);
  (await cookies()).set("nc_staff", t, cookieOpts(14 * 86400));
}
