import { CATEGORIES } from "./catalog";
import { all, get, hashPass, run, tx } from "./db";
import { laterOf, type Hours } from "./hours";
import { feeSql, feeState, startFees } from "./money";
import { UserError } from "./orders";

type Row = Hours & { id: number; corner_id: number; corner: string; corner_status: string; demo: number; created_by: number | null; created_at: number | null; lat: number | null; name: string; cat: string; owner: string | null; phone: string | null; address: string | null; listed: number; paused: number; sent_at: number | null; review_note: string | null; items: number; ends: number | null; held: number; staff: number | null };
/** What a shop must finish, in order, before it can ask to be listed. */
export type Step = { key: "details" | "hours" | "products" | "fee"; title: string; done: boolean };
const stepsOf = (s: Row): Step[] => [
  { key: "details", title: "Shop details", done: !!(s.name && s.owner && s.phone && s.address) },
  { key: "hours", title: "Opening hours", done: s.opens !== null && s.closes !== null },
  { key: "products", title: "Products and prices", done: s.items > 0 },
  { key: "fee", title: "First monthly fee", done: s.ends !== null || s.held > 0 },
];
/** Every shop with the one thing that decides whether shoppers see it, in plain words. */
export function shopStates(id?: number) {
  return all<Row>(`SELECT s.id,s.corner_id,c.name corner,c.status corner_status,c.demo,s.created_by,s.created_at,s.lat,s.name,s.cat,s.owner,s.phone,s.address,s.listed,s.paused,s.sent_at,s.review_note,s.opens,s.closes,s.off_days,(SELECT count(*) FROM products WHERE store_id=s.id) items,
    ${feeSql("s.id")},(SELECT id FROM staff WHERE role='store' AND ref_id=s.id) staff
    FROM stores s JOIN corners c ON c.id=s.corner_id WHERE ?1 IS NULL OR s.id=?1 ORDER BY s.cat,s.id`, id ?? null).map((s) => {
    const fee = feeState(s.ends, Date.now(), s.held).state, shown = !!s.listed && fee !== "never" && s.items > 0, steps = stepsOf(s), left = steps.filter((x) => !x.done), ready = !left.length, waiting = !s.listed && ready && s.sent_at !== null;
    const state = !s.listed ? (waiting ? "Waiting for approval" : ready ? "Ready, request not sent" : `Setting up, ${steps.length - left.length} of ${steps.length} done`) : fee === "never" ? "Approved. Shows after its first fee" : !s.items ? "Approved. Shows after it adds products" : s.corner_status !== "live" ? "Approved. Opens with its Corner" : fee === "closed" ? "Closed, fee unpaid" : s.paused ? "Paused by the shop" : laterOf(s) ?? "Open";
    return { ...s, fee, shown, steps, left, ready, waiting, state };
  });
}
const one = (id: number) => shopStates(id)[0] ?? (() => { throw new UserError("Store not found."); })();

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "store";
/** A web name nobody else has. */
export function freeName(text: string) {
  const base = slugify(text); let u = base, n = 2;
  while (get("SELECT 1 x FROM staff WHERE username=?", u) || get("SELECT 1 x FROM stores WHERE slug=?", u)) u = `${base}-${n++}`;
  return u;
}
export type NewShop = { cornerId: number; shop: string; owner: string; phone: string; cat: string; passcode: string };
/** A shopkeeper opens their own account. Nothing shows to shoppers until the shop is set up, paid for and approved. Returns the login's ID. */
export function createShop(f: NewShop, by: number | null = null): number {
  if (f.passcode.length < 8) throw new UserError("Choose a passcode of 8 characters or more.");
  if (f.passcode.includes(f.phone)) throw new UserError("Your passcode can't contain your mobile number.");
  const pass = hashPass(f.passcode);
  return tx(() => {
    if (!get("SELECT 1 x FROM corners WHERE id=?", f.cornerId)) throw new UserError("Please choose where your shop is.");
    if (get("SELECT 1 x FROM staff WHERE username=?", f.phone)) throw new UserError("This mobile number already has a shop. Please sign in.");
    const color = CATEGORIES.find((c) => c.key === f.cat)!.color;
    const id = Number(run("INSERT INTO stores(corner_id,slug,name,cat,tagline,color,phone,owner,listed,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,0,?,?)", f.cornerId, freeName(f.shop), f.shop, f.cat, "New in your Corner", color, f.phone, f.owner, Date.now(), by).lastInsertRowid);
    return Number(run("INSERT INTO staff(role,ref_id,username,pass) VALUES('store',?,?,?)", id, f.phone, pass).lastInsertRowid);
  });
}
/** The last step. Refused until every other step is done. */
export function sendForApproval(id: number) {
  const s = one(id);
  if (s.listed) throw new UserError("Your shop is already approved.");
  if (!s.ready) throw new UserError(`Finish this first: ${s.left.map((x) => x.title.toLowerCase()).join(", ")}.`);
  run("UPDATE stores SET sent_at=?,review_note=NULL WHERE id=?", Date.now(), id);
}
export function approve(id: number) {
  const s = one(id);
  if (s.listed) return;
  if (!s.ready) throw new UserError(`This shop still has to finish: ${s.left.map((x) => x.title.toLowerCase()).join(", ")}.`);
  if (!s.waiting) throw new UserError("This shop has not sent its request yet.");
  tx(() => { run("UPDATE stores SET listed=1,paused=0,review_note=NULL WHERE id=?", id); startFees(id); });
}
/** Opens a Corner to shoppers. The paid month of every approved shop in it starts today. */
export function openCorner(id: number) {
  const c = get<{ s: number; r: number }>("SELECT (SELECT count(*) FROM stores WHERE corner_id=?1 AND listed=1) s,(SELECT count(*) FROM runners WHERE corner_id=?1) r", id)!;
  if (!c.s || !c.r) throw new UserError("A Corner needs at least one approved shop and one Runner before it opens.");
  tx(() => {
    if (!run("UPDATE corners SET status='live' WHERE id=? AND status<>'live'", id).changes) return;
    for (const s of all<{ id: number }>("SELECT id FROM stores WHERE corner_id=? AND listed=1", id)) startFees(s.id);
  });
}
/** Returns a request with a reason, or hides a shop that was showing. It can fix the problem and send its request again. */
export function sendBack(id: number, note: string) {
  one(id);
  if (note.length < 5) throw new UserError("Write what the shop should fix.");
  run("UPDATE stores SET listed=0,sent_at=NULL,review_note=? WHERE id=?", note, id);
}
