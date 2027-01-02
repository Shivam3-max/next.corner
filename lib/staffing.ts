import { randomInt } from "node:crypto";
import { all, get, hashPass, run, tx } from "./db";
import { UserError } from "./orders";
import { freeName } from "./shops";
import { isJob, JOBS, PERM_KEYS, type Job, type Me, type Perm } from "./team";

/** What happened, by whom. Written once and never edited. */
export function note(me: Pick<Me, "id" | "name">, what: string, at: { corner?: number | null; store?: number | null } = {}) {
  const corner = at.corner ?? (at.store ? get<{ c: number }>("SELECT corner_id c FROM stores WHERE id=?", at.store)?.c : null) ?? null;
  run("INSERT INTO activity(at,staff_id,who,what,corner_id,store_id) VALUES(?,?,?,?,?,?)", Date.now(), me.id, me.name, what.slice(0, 300), corner, at.store ?? null);
}
/** No letters or numbers that look alike. */
export const newPasscode = (n = 10) => Array.from({ length: n }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");

export type MemberInput = { name: string; phone: string; job: string; perms: string[]; corners: number[] | null; target: number };
function clean(f: MemberInput) {
  const name = String(f?.name ?? "").trim().slice(0, 60), phone = String(f?.phone ?? "").replace(/\D/g, "").slice(-10), perms = PERM_KEYS.filter((p) => Array.isArray(f.perms) && f.perms.includes(p)), target = Math.round(Number(f.target) || 0);
  if (name.length < 2) throw new UserError("Enter the person's name.");
  if (phone && !/^[6-9]\d{9}$/.test(phone)) throw new UserError("Enter a valid 10-digit mobile number, or leave it empty.");
  if (!isJob(f.job)) throw new UserError("Choose a job.");
  if (!perms.length) throw new UserError("Tick at least one thing this person can do.");
  if (target < 0 || target > 500) throw new UserError("Enter a monthly target between 0 and 500.");
  const corners = f.corners === null ? null : [...new Set((Array.isArray(f.corners) ? f.corners : []).map(Number))].filter((id) => get("SELECT 1 x FROM corners WHERE id=? AND demo=0", id));
  if (corners && !corners.length) throw new UserError("Choose at least one Corner, or every Corner.");
  return { name, phone, job: f.job as Job, perms: JSON.stringify(perms), corners: corners && JSON.stringify(corners), target };
}
export type Login = { id: number; name: string; job: string; username: string; passcode: string };
/** Makes the login. The person picks their own passcode the first time they sign in. */
export function addMember(f: MemberInput, username = ""): Login {
  const m = clean(f), passcode = newPasscode(12), user = freeName(username || m.name);
  const id = Number(run("INSERT INTO staff(role,ref_id,username,pass,job,name,phone,perms,corners,target,must_change) VALUES('admin',NULL,?,?,?,?,?,?,?,?,1)", user, hashPass(passcode), m.job, m.name, m.phone, m.perms, m.corners, m.target).lastInsertRowid);
  return { id, name: m.name, job: JOBS[m.job].name, username: user, passcode };
}
const isMember = (id: number) => get<{ username: string; name: string }>("SELECT username,name FROM staff WHERE id=? AND role='admin' AND job IS NOT NULL", id) ?? (() => { throw new UserError("Team member not found."); })();
export function editMember(id: number, f: MemberInput) {
  isMember(id); const m = clean(f);
  run("UPDATE staff SET job=?,name=?,phone=?,perms=?,corners=?,target=? WHERE id=?", m.job, m.name, m.phone, m.perms, m.corners, m.target, id);
}
export function freshPasscode(id: number): Login {
  const s = isMember(id), passcode = newPasscode(12);
  tx(() => { run("UPDATE staff SET pass=?,must_change=1 WHERE id=?", hashPass(passcode), id); run("DELETE FROM sessions WHERE staff_id=?", id); run("DELETE FROM attempts WHERE key=?", "login:" + s.username); });
  return { id, name: s.name, job: "", username: s.username, passcode };
}
export function switchMember(id: number, off: boolean) {
  isMember(id);
  tx(() => { run("UPDATE staff SET off=? WHERE id=?", off ? 1 : 0, id); if (off) run("DELETE FROM sessions WHERE staff_id=?", id); });
}
const STARTERS: [Job, string, string][] = [["manager", "Corner Manager 1", "manager-1"], ["field", "Field person 1", "field-1"], ["field", "Field person 2", "field-2"], ["accounts", "Accounts 1", "accounts-1"], ["support", "Support 1", "support-1"], ["catalogue", "Catalogue 1", "catalogue-1"]];
/** One login for each job, ready to hand out. Names are changed later on the same page. */
export function starterTeam(): Login[] {
  if (get("SELECT 1 x FROM staff WHERE job IS NOT NULL")) throw new UserError("You already have team logins. Add one more below.");
  return tx(() => STARTERS.map(([job, name, user]) => addMember({ name, phone: "", job, perms: [...JOBS[job].perms] as Perm[], corners: null, target: job === "field" ? 15 : 0 }, user)));
}

/* ---------- leads ---------- */
export const LEAD = { new: ["To visit", "new"], interested: ["Interested", "packing"], later: ["Come back later", ""], no: ["Not interested", "cancelled"], joined: ["Joined", "delivered"] } as const;
export type LeadStatus = keyof typeof LEAD;
export type Lead = { id: number; corner_id: number | null; area: string; staff_id: number; shop: string; owner: string; phone: string; cat: string; address: string; status: LeadStatus; next_at: number | null; store_id: number | null; created_at: number; updated_at: number; corner: string | null; person: string | null; last: string | null; visits: number };
/** Field people see their own leads. Anyone who runs the shops sees every lead of their Corners. */
export const leadsFor = (me: Me, extra = "1=1", limit = 300) => all<Lead>(`SELECT l.*,c.name corner,f.name person,(SELECT note FROM visits WHERE lead_id=l.id AND note<>'' ORDER BY id DESC LIMIT 1) last,(SELECT count(*) FROM visits WHERE lead_id=l.id) visits
  FROM leads l LEFT JOIN corners c ON c.id=l.corner_id LEFT JOIN staff f ON f.id=l.staff_id WHERE ${extra}${me.can("shops") ? "" : ` AND l.staff_id=${me.id}`} ORDER BY l.status IN('joined','no'),l.next_at IS NULL,l.next_at,l.id DESC LIMIT ${limit}`).filter((l) => maySeeLead(me, l));
export const maySeeLead = (me: Me, l: Pick<Lead, "staff_id" | "corner_id">) => me.can("onboard") && (l.staff_id === me.id || (me.can("shops") && me.inCorner(l.corner_id)));
export type LeadInput = { cornerId: number; area: string; shop: string; owner: string; phone: string; cat: string; address: string };
export function addLead(me: Me, f: LeadInput, cats: readonly string[]) {
  const t = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n), shop = t(f.shop, 80), phone = t(f.phone, 20).replace(/\D/g, "").slice(-10), corner = Number(f.cornerId) || null, area = t(f.area, 120);
  if (shop.length < 2) throw new UserError("Enter the shop's name.");
  if (phone && !/^[6-9]\d{9}$/.test(phone)) throw new UserError("Enter a valid 10-digit mobile number, or leave it empty.");
  if (!cats.includes(f.cat)) throw new UserError("Choose what they sell.");
  if (corner && (!me.inCorner(corner) || !get("SELECT 1 x FROM corners WHERE id=? AND demo=0", corner))) throw new UserError("Choose one of your Corners.");
  if (!corner && area.length < 2) throw new UserError("Write the area.");
  const same = phone && get<{ name: string | null }>("SELECT f.name FROM leads l LEFT JOIN staff f ON f.id=l.staff_id WHERE l.phone=? AND l.status<>'no'", phone);
  if (same) throw new UserError(`${same.name ?? "The owner"} already has this shop as a lead.`);
  if (phone && get("SELECT 1 x FROM staff WHERE role='store' AND username=?", phone)) throw new UserError("This mobile number already has a shop.");
  return Number(run("INSERT INTO leads(corner_id,area,staff_id,shop,owner,phone,cat,address,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,'new',?,?)", corner, area, me.id, shop, t(f.owner, 60), phone, f.cat, t(f.address, 200), Date.now(), Date.now()).lastInsertRowid);
}
export function visitLead(me: Me, id: number, status: string, text: string, next: number | null) {
  const l = get<Lead>("SELECT * FROM leads WHERE id=?", id);
  if (!l || !maySeeLead(me, l)) throw new UserError("Lead not found.");
  if (l.status === "joined") throw new UserError("This shop has already joined.");
  if (!["new", "interested", "later", "no"].includes(status)) throw new UserError("Choose how it went.");
  if (next !== null && !(next > Date.now() - 864e5 && next < Date.now() + 366 * 864e5)) throw new UserError("Choose a date in the next year.");
  tx(() => {
    run("UPDATE leads SET status=?,next_at=?,updated_at=? WHERE id=?", status, status === "no" ? null : next, Date.now(), id);
    run("INSERT INTO visits(lead_id,staff_id,who,status,note,at) VALUES(?,?,?,?,?,?)", id, me.id, me.name, status, text.trim().slice(0, 300), Date.now());
  });
}
/** What each person who brings in shops has done since a date. */
export type Score = { id: number; name: string; off: number; target: number; leads: number; visits: number; shops: number; paid: number; live: number; cash: number };
export const scores = (since: number, id: number | null = null) => all<Score>(`SELECT f.id,f.name,f.off,COALESCE(f.target,0) target,
  (SELECT count(*) FROM leads WHERE staff_id=f.id AND created_at>=?1) leads,(SELECT count(*) FROM visits WHERE staff_id=f.id AND at>=?1) visits,
  (SELECT count(*) FROM stores WHERE created_by=f.id AND created_at>=?1) shops,
  (SELECT count(*) FROM stores s WHERE s.created_by=f.id AND (SELECT min(created_at) FROM store_fees WHERE store_id=s.id AND voided_at IS NULL)>=?1) paid,
  (SELECT count(*) FROM stores WHERE created_by=f.id AND created_at>=?1 AND listed=1) live,
  (SELECT COALESCE(sum(amount),0) FROM store_fees WHERE held_by=f.id AND voided_at IS NULL)-(SELECT COALESCE(sum(amount),0) FROM cash_ins WHERE staff_id=f.id AND voided_at IS NULL) cash
  FROM staff f WHERE f.role='admin' AND f.job IS NOT NULL AND f.perms LIKE '%"onboard"%' AND (?2 IS NULL OR f.id=?2) ORDER BY paid DESC,shops DESC,visits DESC,f.name`, since, id);
