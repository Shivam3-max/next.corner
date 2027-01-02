import { CATEGORIES } from "./catalog";
import { RULES } from "./config";
import { all, get, run } from "./db";
import { dayStart, feeSql, feeState } from "./money";
import { shopStates } from "./shops";

const DAY = 864e5, IST = 198e5;
const inside = (col: string, ids: Set<number>) => `${col} IN (${[...ids].map(Number).join(",") || "-1"})`;
export const SPANS = [[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"]] as const;
/** The last `days` days, today included, and the same number of days just before them. */
export function span(days: number, now = Date.now()) { const to = dayStart(now) + DAY, from = to - days * DAY; return { days, from, to, was: from - days * DAY }; }
export type Span = ReturnType<typeof span>;

/* Every number below is about orders placed inside the dates, so one order is never counted in two periods. */
export type Kpi = { placed: number; delivered: number; cancelled: number; sales: number; items: number; mins: number | null; people: number; fresh: number };
const kpi = (ids: Set<number>, from: number, to: number) => get<Kpi>(`SELECT count(*) placed,COALESCE(sum(status='delivered'),0) delivered,COALESCE(sum(status='cancelled'),0) cancelled,COALESCE(sum(CASE WHEN status='delivered' THEN total END),0) sales,COALESCE(sum(CASE WHEN status='delivered' THEN subtotal END),0) items,
  avg(CASE WHEN status='delivered' AND slot=? THEN (delivered_at-created_at)/60000.0 END) mins,count(DISTINCT CASE WHEN status='delivered' THEN phone END) people,
  count(DISTINCT CASE WHEN status='delivered' AND NOT EXISTS(SELECT 1 FROM orders p WHERE p.phone=o.phone AND p.status='delivered' AND p.created_at<?) THEN phone END) fresh
  FROM orders o WHERE created_at>=? AND created_at<? AND ${inside("corner_id", ids)}`, "15–30 min", from, from, to)!;
export const kpis = (ids: Set<number>, s: Span) => ({ now: kpi(ids, s.from, s.to), was: kpi(ids, s.was, s.from) });
/** "+12%" against the period before, or null when there is nothing to compare with. */
export const change = (now: number, was: number) => (was ? Math.round(((now - was) / was) * 100) : null);

export type Point = { label: string; sales: number; orders: number };
export function byDay(ids: Set<number>, s: Span): Point[] {
  const rows = new Map(all<{ d: number; n: number; t: number }>(`SELECT CAST((created_at-?)/${DAY} AS INTEGER) d,count(*) n,COALESCE(sum(CASE WHEN status='delivered' THEN total END),0) t FROM orders WHERE created_at>=? AND created_at<? AND ${inside("corner_id", ids)} GROUP BY d`, s.from, s.from, s.to).map((r) => [Math.floor(r.d), r]));
  const f = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
  return Array.from({ length: s.days }, (_, i) => ({ label: f.format(s.from + i * DAY), sales: rows.get(i)?.t ?? 0, orders: rows.get(i)?.n ?? 0 }));
}
export function byHour(ids: Set<number>, s: Span): Point[] {
  const rows = new Map(all<{ h: number; n: number; t: number }>(`SELECT ((created_at+${IST})/3600000)%24 h,count(*) n,COALESCE(sum(CASE WHEN status='delivered' THEN total END),0) t FROM orders WHERE created_at>=? AND created_at<? AND ${inside("corner_id", ids)} GROUP BY h`, s.from, s.to).map((r) => [Math.floor(r.h), r]));
  const name = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
  return Array.from({ length: 24 }, (_, h) => ({ label: name(h), sales: rows.get(h)?.t ?? 0, orders: rows.get(h)?.n ?? 0 }));
}
const LINES = "order_items i JOIN order_stores x ON x.id=i.order_store_id JOIN orders o ON o.id=x.order_id";
export const topProducts = (ids: Set<number>, s: Span) => all<{ name: string; unit: string; qty: number; sales: number }>(`SELECT i.name,i.unit,sum(i.qty) qty,sum(i.qty*i.price) sales FROM ${LINES} WHERE o.status='delivered' AND x.status='picked' AND i.ok=1 AND o.created_at>=? AND o.created_at<? AND ${inside("o.corner_id", ids)} GROUP BY i.name,i.unit ORDER BY qty DESC,sales DESC LIMIT 10`, s.from, s.to);
/** Ordered, but the shop didn't have it. This is money left on the table. */
export const missed = (ids: Set<number>, s: Span) => all<{ name: string; unit: string; shop: string; times: number; lost: number }>(`SELECT i.name,i.unit,t.name shop,count(*) times,sum(i.qty*i.price) lost FROM ${LINES} JOIN stores t ON t.id=x.store_id WHERE i.ok=0 AND o.created_at>=? AND o.created_at<? AND ${inside("o.corner_id", ids)} GROUP BY i.name,i.unit,x.store_id ORDER BY lost DESC LIMIT 10`, s.from, s.to);
export function byCategory(ids: Set<number>, s: Span) {
  return all<{ cat: string; sales: number }>(`SELECT t.cat,sum(i.qty*i.price) sales FROM ${LINES} JOIN stores t ON t.id=x.store_id WHERE o.status='delivered' AND x.status='picked' AND i.ok=1 AND o.created_at>=? AND o.created_at<? AND ${inside("o.corner_id", ids)} GROUP BY t.cat ORDER BY sales DESC`, s.from, s.to)
    .map((r) => ({ name: CATEGORIES.find((c) => c.key === r.cat)?.name ?? r.cat, sales: r.sales }));
}

export type Health = { id: number; name: string; cat: string; orders: number; sales: number; accept: number | null; refused: number; missing: number; score: number | null; word: string };
/** How well each shop serves: answers quickly, accepts orders, has what it lists. No score until five orders, because fewer say little. */
export function shopHealth(ids: Set<number>, s: Span): Health[] {
  return all<Omit<Health, "score" | "word" | "missing" | "refused"> & { no: number; lines: number; gone: number }>(`SELECT t.id,t.name,t.cat,count(x.id) orders,COALESCE(sum(CASE WHEN x.status='picked' AND o.status='delivered' THEN x.subtotal END),0) sales,avg(CASE WHEN o.slot=? THEN (x.accepted_at-o.created_at)/60000.0 END) accept,
      COALESCE(sum(x.status='rejected' AND x.accepted_at IS NULL AND o.status<>'cancelled'),0) no,COALESCE(sum((SELECT count(*) FROM order_items WHERE order_store_id=x.id)),0) lines,COALESCE(sum((SELECT count(*) FROM order_items WHERE order_store_id=x.id AND ok=0)),0) gone
      FROM stores t LEFT JOIN (order_stores x JOIN orders o ON o.id=x.order_id AND o.created_at>=? AND o.created_at<?) ON x.store_id=t.id WHERE t.listed=1 AND ${inside("t.corner_id", ids)} GROUP BY t.id`, "15–30 min", s.from, s.to).map(({ no, lines, gone, ...r }) => {
    const refused = r.orders ? (no / r.orders) * 100 : 0, missing = lines ? (gone / lines) * 100 : 0;
    const score = r.orders < 5 ? null : Math.max(0, Math.round(100 - refused * 1.5 - missing * 1.5 - Math.max(0, (r.accept ?? 0) - 2) * 4));
    return { ...r, refused: Math.round(refused), missing: Math.round(missing), score, word: score === null ? "Too few orders" : score >= 85 ? "Strong" : score >= 65 ? "Fair" : "Needs help" };
  }).sort((a, b) => b.sales - a.sales || b.orders - a.orders || a.name.localeCompare(b.name));
}
export const runnerWork = (ids: Set<number>, s: Span) => all<{ id: number; name: string; done: number; mins: number | null; value: number }>(`SELECT r.id,r.name,count(o.id) done,avg((o.delivered_at-(SELECT max(picked_at) FROM order_stores WHERE order_id=o.id))/60000.0) mins,COALESCE(sum(o.total),0) value FROM runners r LEFT JOIN orders o ON o.runner_id=r.id AND o.status='delivered' AND o.created_at>=? AND o.created_at<? WHERE ${inside("r.corner_id", ids)} GROUP BY r.id ORDER BY done DESC,r.name`, s.from, s.to);

/* ---------- demand ---------- */
/** Counts what people look for, with nothing about who looked. Anything like a phone number or email is skipped. */
export function countSearch(cornerId: number, typed: string, found: number) {
  const q = typed.toLowerCase().replace(/\s+/g, " ").trim(), today = dayStart();
  if (q.length < 3 || q.length > 40 || /\d{5,}|@/.test(q)) return;
  if (!get("SELECT 1 x FROM searches WHERE day=? AND corner_id=? AND q=?", today, cornerId, q) && get<{ n: number }>("SELECT count(*) n FROM searches WHERE day=?", today)!.n >= 3000) return;
  run("INSERT INTO searches VALUES(?,?,?,?,1) ON CONFLICT(day,corner_id,q) DO UPDATE SET n=n+1,found=excluded.found", today, cornerId, q, found);
}
/** Search runs while people type, so "pan" on the way to "paneer" is left out. */
export function searched(ids: Set<number>, s: Span, none: boolean) {
  const l = all<{ q: string; n: number }>(`SELECT q,sum(n) n FROM searches WHERE day>=? AND day<? AND ${inside("corner_id", ids)} GROUP BY q HAVING ${none ? "max(found)=0" : "max(found)>0"} ORDER BY n DESC,q LIMIT 400`, s.from, s.to), every = l.map((x) => x.q);
  return l.filter((x) => !every.some((q) => q !== x.q && q.startsWith(x.q))).slice(0, 12);
}
export const wanted = (limit = 12) => all<{ area: string; n: number }>("SELECT area,count(*) n FROM waitlist GROUP BY lower(area) ORDER BY n DESC LIMIT " + Number(limit));

/* ---------- shop fees ---------- */
export function feePicture(ids: Set<number>, now = Date.now()) {
  const l = all<{ id: number; name: string; phone: string | null; ends: number | null; held: number }>(`SELECT s.id,s.name,s.phone,${feeSql("s.id")} FROM stores s WHERE ${inside("s.corner_id", ids)}`).map((x) => ({ ...x, state: feeState(x.ends, now, x.held).state }));
  const paying = l.filter((x) => x.state === "ok" || x.state === "soon" || x.state === "waiting").length;
  return { paying, monthly: paying * RULES.storeFee, soon: l.filter((x) => x.state === "soon"), late: l.filter((x) => x.state === "over"), lost: l.filter((x) => x.state === "closed") };
}

/* ---------- customers ---------- */
export type Customer = { phone: string; name: string; orders: number; spent: number; first: number; last: number; corner: string; group: string };
export const GROUPS = { new: "New", regular: "Regular", quiet: "Gone quiet", once: "Ordered before" } as const;
export type Group = keyof typeof GROUPS;
/** One row for each mobile number with a delivered order. People who deleted their details are left out. */
export function customers(ids: Set<number>, now = Date.now()): (Customer & { key: Group })[] {
  return all<Omit<Customer, "group">>(`SELECT o.phone,(SELECT name FROM orders WHERE phone=o.phone ORDER BY id DESC LIMIT 1) name,count(*) orders,sum(o.total) spent,min(o.created_at) first,max(o.created_at) last,(SELECT c.name FROM corners c JOIN orders z ON z.corner_id=c.id WHERE z.phone=o.phone ORDER BY z.id DESC LIMIT 1) corner
    FROM orders o WHERE o.status='delivered' AND o.phone<>'' AND ${inside("o.corner_id", ids)} GROUP BY o.phone ORDER BY last DESC`).map((c) => {
    const key: Group = now - c.last > 30 * DAY ? "quiet" : c.orders >= 3 ? "regular" : now - c.first < 30 * DAY ? "new" : "once";
    return { ...c, key, group: GROUPS[key] };
  });
}

/* ---------- what needs someone now ---------- */
export type Todo = { key: string; n: number; text: string; href: string; hot: boolean };
const few = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export function todos(ids: Set<number>, can: (p: "orders" | "approve" | "money" | "fees" | "shops") => boolean, now = Date.now()): Todo[] {
  const n = (sql: string, ...p: number[]) => get<{ n: number }>(sql, ...p)!.n, out: Todo[] = [];
  const add = (key: string, count: number, one: string, many: string, href: string, hot = false) => { if (count) out.push({ key, n: count, text: few(count, one, many), href, hot }); };
  const c = (col: string) => inside(col, ids);
  if (can("orders")) {
    add("late", n(`SELECT count(DISTINCT o.id) n FROM orders o JOIN order_stores x ON x.order_id=o.id WHERE x.status='new' AND o.status IN('placed','packing') AND o.slot='15–30 min' AND o.created_at<? AND ${c("o.corner_id")}`, now - RULES.lateAcceptMs), "order where a shop isn't answering", "orders where a shop isn't answering", "/admin", true);
    add("code", n(`SELECT count(*) n FROM orders WHERE status='on_the_way' AND otp_tries>=5 AND ${c("corner_id")}`), "order with a locked delivery code", "orders with a locked delivery code", "/admin", true);
  }
  const shops = can("approve") || can("shops") ? shopStates().filter((s) => ids.has(s.corner_id)) : [];
  if (can("approve")) add("approve", shops.filter((s) => s.waiting).length, "shop waiting for approval", "shops waiting for approval", "/admin/growth", true);
  if (can("money")) {
    add("refund", n(`SELECT count(*) n FROM orders WHERE refund_due>0 AND refunded_at IS NULL AND ${c("corner_id")}`), "refund to send", "refunds to send", "/admin/money", true);
    add("upi", n(`SELECT count(*) n FROM orders WHERE paid_how='upi' AND matched_at IS NULL AND status='delivered' AND ${c("corner_id")}`), "UPI payment to check", "UPI payments to check", "/admin/money");
    add("feecheck", n(`SELECT count(*) n FROM store_fees f JOIN stores s ON s.id=f.store_id WHERE f.to_check=1 AND f.voided_at IS NULL AND ${c("s.corner_id")}`), "shop fee to find in the bank", "shop fees to find in the bank", "/admin/money");
  }
  if (can("fees")) { const f = feePicture(ids, now); add("over", f.late.length + f.lost.length, "shop fee overdue", "shop fees overdue", "/admin/fees", true); add("soon", f.soon.length, "shop fee ends within 5 days", "shop fees end within 5 days", "/admin/fees"); }
  if (can("shops")) {
    add("stuck", shops.filter((s) => !s.listed && !s.waiting && s.created_at && now - s.created_at > 3 * DAY).length, "shop stuck in setup for 3 days", "shops stuck in setup for 3 days", "/admin/growth");
    add("spot", shops.filter((s) => s.listed && s.lat === null).length, "live shop without a map location", "live shops without a map location", "/admin/growth");
    add("ask", n(`SELECT count(*) n FROM questions q JOIN stores s ON s.id=q.store_id WHERE q.reply IS NULL AND q.created_at<? AND ${c("s.corner_id")}`, now - DAY), "shopper question unanswered for a day", "shopper questions unanswered for a day", "/admin/growth");
    add("swap", n(`SELECT count(*) n FROM swaps w JOIN stores s ON s.id=w.store_id WHERE w.status='open' AND w.created_at<? AND ${c("s.corner_id")}`, now - DAY), "swap open for a day", "swaps open for a day", "/admin/growth");
  }
  return out.sort((a, b) => Number(b.hot) - Number(a.hot));
}

/** Text for Excel. A cell that starts like a formula is made harmless, because names are typed by strangers. */
export const csv = (rows: (string | number | null)[][]) => "\uFEFF" + rows.map((r) => r.map((v) => { let t = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(",")).join("\r\n");
