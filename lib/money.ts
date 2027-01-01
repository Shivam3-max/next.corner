import { all } from "./db";
import { RULES } from "./config";
/** Month so far, India time. Only delivered orders count. */
export function monthStart(now = Date.now()) {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(now).split("-");
  return Date.parse(`${y}-${m}-01T00:00:00+05:30`);
}
export const dayStart = (now = Date.now()) => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now) + "T00:00:00+05:30");
export function storeMonth(cornerId: number | null, storeId: number | null = null) {
  return all<{ id: number; name: string; orders: number; sales: number }>(
    `SELECT s.id,s.name,count(o.id) orders,COALESCE(sum(CASE WHEN o.id IS NOT NULL THEN x.subtotal END),0) sales FROM stores s
     LEFT JOIN order_stores x ON x.store_id=s.id AND x.status='picked' LEFT JOIN orders o ON o.id=x.order_id AND o.status='delivered' AND o.delivered_at>=?1
     WHERE (?2 IS NULL OR s.corner_id=?2) AND (?3 IS NULL OR s.id=?3) GROUP BY s.id ORDER BY sales DESC,s.id`, monthStart(), cornerId, storeId)
    .map((s) => { const perOrder = s.orders * RULES.storePerOrder; return { ...s, perOrder, monthly: RULES.storeMonthly, net: s.sales - perOrder - RULES.storeMonthly }; });
}
