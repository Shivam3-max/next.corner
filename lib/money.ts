import { all, get, run, tx } from "./db";
import { RULES } from "./config";
import { upiOk } from "./settings";
import { UserError } from "./orders";
import type { Order } from "./types";
const fail = (m: string): never => { throw new UserError(m); };

/* ---------- India-time dates ---------- */
const ymd = (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(t).split("-").map(Number);
const at = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) - 198e5; // midnight in India
export const dayStart = (now = Date.now()) => { const [y, m, d] = ymd(now); return at(y, m, d); };
/** Month so far, India time. Only delivered orders count. */
export const monthStart = (now = Date.now()) => { const [y, m] = ymd(now); return at(y, m, 1); };
export function addMonths(t: number, n: number) {
  const [y, m, d] = ymd(t), last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return at(y, m + n, Math.min(d, last));
}
export const day = (t: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(t);
export const clock = (t: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(t);

export function storeMonth(cornerId: number | null, storeId: number | null = null) {
  return all<{ id: number; name: string; orders: number; sales: number }>(
    `SELECT s.id,s.name,count(o.id) orders,COALESCE(sum(CASE WHEN o.id IS NOT NULL THEN x.subtotal END),0) sales FROM stores s
     LEFT JOIN order_stores x ON x.store_id=s.id AND x.status='picked' LEFT JOIN orders o ON o.id=x.order_id AND o.status='delivered' AND o.delivered_at>=?1
     WHERE (?2 IS NULL OR s.corner_id=?2) AND (?3 IS NULL OR s.id=?3) GROUP BY s.id ORDER BY sales DESC,s.id`, monthStart(), cornerId, storeId);
}

/* ---------- paying the shops ----------
   Shoppers pay NextCorner once for the whole Bag, plus delivery, which NextCorner keeps.
   Shops get every rupee of their own sales. Each delivered part is then owed
   to its own shop until a payout covers it, so no rupee is paid twice or missed. */
export type Due = { id: number; name: string; phone: string | null; orders: number; sales: number; since: number };
export function payoutsDue(storeId: number | null = null): Due[] {
  return all<Due>(
    `SELECT s.id,s.name,s.phone,count(*) orders,sum(x.subtotal) sales,min(o.delivered_at) since FROM order_stores x JOIN orders o ON o.id=x.order_id JOIN stores s ON s.id=x.store_id
     WHERE o.status='delivered' AND x.status='picked' AND x.payout_id IS NULL AND (?1 IS NULL OR s.id=?1) GROUP BY s.id ORDER BY s.name`, storeId);
}
export function payStore(storeId: number, expected: number, method: string, ref: string) {
  if (method !== "cash" && method !== "upi" && method !== "bank") fail("Choose how you paid the shop.");
  if (method !== "cash" && ref.trim().length < 4) fail("Enter the payment reference number.");
  return tx(() => {
    const d = payoutsDue(storeId)[0];
    if (!d) return fail("Nothing is owed to this shop.");
    if (d.sales !== expected) fail("The amount changed because a new order was delivered. Refresh and check it again.");
    const id = Number(run("INSERT INTO payouts(store_id,orders,amount,method,ref,created_at) VALUES(?,?,?,?,?,?)", storeId, d.orders, d.sales, method, ref.trim().slice(0, 60), Date.now()).lastInsertRowid);
    run("UPDATE order_stores SET payout_id=? WHERE store_id=? AND status='picked' AND payout_id IS NULL AND order_id IN(SELECT id FROM orders WHERE status='delivered')", id, storeId);
    return id;
  });
}
export const voidPayout = (id: number) => tx(() => {
  if (!run("UPDATE payouts SET voided_at=? WHERE id=? AND voided_at IS NULL", Date.now(), id).changes) fail("Payout not found.");
  run("UPDATE order_stores SET payout_id=NULL WHERE payout_id=?", id);
});

/* ---------- where a shop's money goes ---------- */
export type PayTo = { store_id: number; name: string; upi: string | null; account: string | null; ifsc: string | null; changes: number; at: number };
export type PayToInput = { way: string; name: string; upi?: string; account?: string; ifsc?: string };
export const payTo = (storeId: number) => get<PayTo>("SELECT * FROM pay_to WHERE store_id=?", storeId);
/** Short enough to recognise, not enough to copy. */
export const payToShort = (p?: PayTo) => (!p ? "" : p.upi ? `UPI ${p.upi}, ${p.name}` : `Account ending ${p.account!.slice(-4)}, ${p.name}`);
export function setPayTo(storeId: number, f: PayToInput) {
  const name = String(f?.name ?? "").trim().slice(0, 60), upi = String(f?.upi ?? "").trim(), account = String(f?.account ?? "").replace(/\s/g, ""), ifsc = String(f?.ifsc ?? "").trim().toUpperCase(), bank = f?.way === "bank";
  if (name.length < 2) fail("Enter the name on the account.");
  if (!bank && !upiOk(upi)) fail("Check the UPI ID. It looks like name@bank.");
  if (bank && !/^\d{9,18}$/.test(account)) fail("Check the account number. It has 9 to 18 digits.");
  if (bank && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) fail("Check the IFSC code. It has 11 letters and numbers, and the fifth is a zero.");
  run("INSERT INTO pay_to(store_id,name,upi,account,ifsc,changes,at) VALUES(?,?,?,?,?,0,?) ON CONFLICT(store_id) DO UPDATE SET name=excluded.name,upi=excluded.upi,account=excluded.account,ifsc=excluded.ifsc,changes=changes+1,at=excluded.at", storeId, name, bank ? null : upi, bank ? account : null, bank ? ifsc : null, Date.now());
}
/** New details deserve a phone call first: someone else may have changed them. */
export const justChanged = (p?: PayTo) => !!p && p.changes > 0 && Date.now() - p.at < 7 * 864e5;
/** The delivered orders inside one payout, or the ones still waiting for it. */
export const ordersIn = (storeId: number, payoutId: number | null) => all<{ code: string; amount: number; at: number }>("SELECT o.code,x.subtotal amount,o.delivered_at at FROM order_stores x JOIN orders o ON o.id=x.order_id WHERE x.store_id=? AND o.status='delivered' AND x.status='picked' AND x.payout_id IS ? ORDER BY o.delivered_at DESC LIMIT 200", storeId, payoutId);

/* ---------- cash with Runners ---------- */
export function cashWith(runnerId: number | null = null) {
  return all<{ id: number; name: string; got: number; given: number; held: number }>(
    `SELECT *,got-given held FROM (SELECT r.id,r.name,
      (SELECT COALESCE(sum(total),0) FROM orders WHERE runner_id=r.id AND status='delivered' AND paid_how='cash') got,
      (SELECT COALESCE(sum(amount),0) FROM handovers WHERE runner_id=r.id AND voided_at IS NULL) given FROM runners r WHERE ?1 IS NULL OR r.id=?1) ORDER BY id`, runnerId);
}
export const takeCash = (runnerId: number, amount: number) => tx(() => {
  const r = cashWith(runnerId)[0];
  if (!r) return fail("Runner not found.");
  if (!Number.isInteger(amount) || amount < 1) fail("Enter the cash you received, in whole rupees.");
  if (amount > r.held) fail(`${r.name} is holding ₹${r.held}. You can't take more than that.`);
  run("INSERT INTO handovers(runner_id,amount,created_at) VALUES(?,?,?)", runnerId, amount, Date.now());
});
export const voidHandover = (id: number) => { if (!run("UPDATE handovers SET voided_at=? WHERE id=? AND voided_at IS NULL", Date.now(), id).changes) fail("Entry not found."); };

/** Shop fee cash carried by team members. Counted the same way as Runner cash. */
export function teamCash(staffId: number | null = null) {
  return all<{ id: number; name: string; got: number; given: number; held: number }>(
    `SELECT *,got-given held FROM (SELECT f.id,f.name,
      (SELECT COALESCE(sum(amount),0) FROM store_fees WHERE held_by=f.id AND voided_at IS NULL) got,
      (SELECT COALESCE(sum(amount),0) FROM cash_ins WHERE staff_id=f.id AND voided_at IS NULL) given FROM staff f WHERE f.job IS NOT NULL AND (?1 IS NULL OR f.id=?1)) ORDER BY name`, staffId);
}
export const takeTeamCash = (staffId: number, amount: number, who: string) => tx(() => {
  const r = teamCash(staffId)[0];
  if (!r) return fail("Team member not found.");
  if (!Number.isInteger(amount) || amount < 1) fail("Enter the cash you received, in whole rupees.");
  if (amount > r.held) fail(`${r.name} is holding ₹${r.held}. You can't take more than that.`);
  run("INSERT INTO cash_ins(staff_id,amount,who,created_at) VALUES(?,?,?,?)", staffId, amount, who, Date.now());
});
export const voidTeamCash = (id: number) => { if (!run("UPDATE cash_ins SET voided_at=? WHERE id=? AND voided_at IS NULL", Date.now(), id).changes) fail("Entry not found."); };

/* ---------- what shops pay NextCorner ---------- */
export type Fee = { held_by: number | null; by_staff: number | null; to_check: number; id: number; store_id: number; amount: number; method: "cash" | "online"; ref: string; starts: number | null; ends: number | null; created_at: number; voided_at: number | null };
/** Demo receipts are numbered below zero, so real receipt numbers never skip. */
export const receiptNo = (id: number) => (id < 0 ? "DEMO-" : "NCR-") + String(Math.abs(id)).padStart(4, "0");
export const feesOf = (storeId: number) => all<Fee>("SELECT * FROM store_fees WHERE store_id=? ORDER BY abs(id) DESC LIMIT 12", storeId);
/** The dates on a receipt. A month paid for before the shop opens has none yet. */
export const covers = (f: Pick<Fee, "starts" | "ends">) => (f.starts && f.ends ? `${day(f.starts)} to ${day(f.ends - 1)}` : "One month from the day the shop opens");
export type FeeState = { state: "never" | "waiting" | "ok" | "soon" | "over" | "closed"; ends: number | null };
export const closesAt = (ends: number) => ends + RULES.feeGraceDays * 864e5;
/** `held` is how many paid months have not started, because the shop is not open yet. */
export function feeState(ends: number | null, now = Date.now(), held = 0): FeeState {
  return { ends, state: held && (!ends || closesAt(ends) <= now) ? "waiting" : !ends ? "never" : closesAt(ends) <= now ? "closed" : ends <= now ? "over" : ends - now < 5 * 864e5 ? "soon" : "ok" };
}
export const paidUntil = (storeId: number) => get<{ e: number | null }>("SELECT max(ends) e FROM store_fees WHERE store_id=? AND voided_at IS NULL", storeId)!.e;
/** SQL for the two facts feeState needs about a shop, given the column holding its ID. */
export const feeSql = (id: string) => `(SELECT max(ends) FROM store_fees WHERE store_id=${id} AND voided_at IS NULL) ends,(SELECT count(*) FROM store_fees WHERE store_id=${id} AND voided_at IS NULL AND starts IS NULL) held`;
export const feeOf = (storeId: number, now = Date.now()) => { const f = get<{ ends: number | null; held: number }>(`SELECT ${feeSql("?1")}`, storeId)!; return feeState(f.ends, now, f.held); };
/** Who typed a payment in. `office` people bank it themselves. Anyone else carries the cash until the office takes it. */
export type By = { id: number; office: boolean };
export function recordFee(storeId: number, method: string, ref: string, now = Date.now(), by?: By) {
  if (method !== "cash" && method !== "online") fail("Choose cash or online.");
  if (method === "online" && ref.trim().length < 4) fail("Enter the payment reference number.");
  return tx(() => {
    const id = addFee(storeId, RULES.storeFee, method, ref, now);
    if (by) run("UPDATE store_fees SET by_staff=?,held_by=?,to_check=? WHERE id=?", by.id, !by.office && method === "cash" ? by.id : null, !by.office && method === "online" ? 1 : 0, id);
    return id;
  });
}
function addFee(storeId: number, amount: number, method: string, ref: string, now = Date.now()) {
  if (!get("SELECT 1 x FROM stores WHERE id=?", storeId)) fail("Store not found.");
  if (method === "online" && get("SELECT 1 x FROM store_fees WHERE ref=? AND method='online' AND voided_at IS NULL", ref.trim())) fail("That reference number is already on another receipt.");
  const demo = get("SELECT 1 x FROM stores s JOIN corners c ON c.id=s.corner_id WHERE s.id=? AND c.demo=1", storeId);
  const id = Number(run("INSERT INTO store_fees(id,store_id,amount,method,ref,created_at) VALUES(?,?,?,?,?,?)", demo ? Math.min(0, get<{ i: number | null }>("SELECT min(id) i FROM store_fees")!.i ?? 0) - 1 : null, storeId, amount, method, ref.trim().slice(0, 60), now).lastInsertRowid);
  startFees(storeId, now);
  return id;
}
/** Puts dates on paid months. Call it when a payment arrives, a shop is approved or its Corner opens.
    Paying early, or within the five days the shop stays open, carries on from the old end date.
    Otherwise the month starts today, but only once the shop is approved and its Corner is open. */
export function startFees(storeId: number, now = Date.now()) {
  const open = !!get("SELECT 1 x FROM stores s JOIN corners c ON c.id=s.corner_id WHERE s.id=? AND s.listed=1 AND c.status='live'", storeId);
  for (const f of all<{ id: number }>("SELECT id FROM store_fees WHERE store_id=? AND starts IS NULL AND voided_at IS NULL ORDER BY abs(id)", storeId)) {
    const end = paidUntil(storeId), running = end !== null && closesAt(end) > now;
    if (!running && !open) return;
    const starts = running ? end : dayStart(now);
    run("UPDATE store_fees SET starts=?,ends=? WHERE id=?", starts, addMonths(starts, RULES.storeFeeMonths), f.id);
  }
}
/** A shop's fee paid through Razorpay. Safe to call twice, like markOnline: one payment makes one receipt. */
export const openFeeOrder = (rzpOrder: string, storeId: number, rupees: number) => run("INSERT INTO fee_orders(rzp_order,store_id,rupees,created_at) VALUES(?,?,?,?)", rzpOrder, storeId, rupees, Date.now());
export const markFeePaid = (rzpOrder: string, paymentId: string) => tx(() => {
  const o = get<{ store_id: number; rupees: number; fee_id: number | null }>("SELECT * FROM fee_orders WHERE rzp_order=?", rzpOrder);
  if (!o || o.fee_id) return !!o;
  run("UPDATE fee_orders SET fee_id=? WHERE rzp_order=?", addFee(o.store_id, o.rupees, "online", paymentId), rzpOrder);
  return true;
});
export const voidFee = (id: number) => tx(() => {
  const f = get<Fee>("SELECT * FROM store_fees WHERE id=? AND voided_at IS NULL", id);
  if (!f) return fail("Receipt not found.");
  if (get("SELECT 1 x FROM store_fees WHERE store_id=? AND abs(id)>abs(?) AND voided_at IS NULL", f.store_id, id)) fail("Cancel this shop's newer receipt first.");
  run("UPDATE store_fees SET voided_at=? WHERE id=?", Date.now(), id);
});

/* ---------- online payments ---------- */
/** Safe to call twice: the shopper's browser and Razorpay's own message may both report one payment. */
export const markOnline = (rzpOrder: string, paymentId: string, paise: number | null) => tx(() => {
  const o = get<Order>("SELECT * FROM orders WHERE rzp_order=?", rzpOrder);
  if (!o || o.paid_ref === paymentId) return !!o;
  // Paid some other way already, or cancelled while paying: the money has to go back.
  if (o.paid_at || o.status === "cancelled") { run("UPDATE orders SET refund_due=?,refunded_at=NULL WHERE id=?", paise ? Math.round(paise / 100) : o.total, o.id); return true; }
  if (paise !== null && paise !== o.total * 100) return false;
  run("UPDATE orders SET paid_at=?,paid_how='razorpay',paid_ref=?,matched_at=? WHERE id=?", Date.now(), paymentId, Date.now(), o.id);
  return true;
});
export const upiToCheck = (demo = 0) => all<Order & { runner: string | null }>("SELECT o.*,r.name runner FROM orders o LEFT JOIN runners r ON r.id=o.runner_id WHERE o.paid_how='upi' AND o.matched_at IS NULL AND o.status='delivered' AND o.corner_id IN (SELECT id FROM corners WHERE demo=?) ORDER BY o.paid_at LIMIT 100", demo);
export const refundsDue = (demo = 0) => all<Order>("SELECT * FROM orders WHERE refund_due>0 AND refunded_at IS NULL AND corner_id IN (SELECT id FROM corners WHERE demo=?) ORDER BY id", demo);
