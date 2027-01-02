import { all as rowsOf, get } from "./db";
import { laterOf, type Hours } from "./hours";
import { CLOSED, PRODUCT_SQL } from "./orders";
import type { Product, Store } from "./types";
const SELLABLE = `(p.in_stock=0 OR ${CLOSED})`;
/** Every row says whether its shop is shut for now. */
const all = <T extends Hours>(sql: string, ...p: Parameters<typeof get>[1][]) => rowsOf<T>(sql, ...p).map((r): T & { later?: string | null } => ({ ...r, later: laterOf(r) }));
/** Ready now first, then shops that open later, then what can't be ordered. */
const rank = (p: Product) => (p.paused || !p.in_stock ? 2 : p.later ? 1 : 0), openFirst = (l: Product[]) => l.sort((a, b) => rank(a) - rank(b));
/** Shoppers only see shops that Admin approved, that have paid once and listed something, and only what those shops listed. */
const JOINED = "s.listed=1 AND EXISTS(SELECT 1 FROM store_fees WHERE store_id=s.id AND voided_at IS NULL)";
export const storesIn = (c: number) => all<Store & { items: number }>(`SELECT s.id,s.corner_id,s.slug,s.name,s.cat,s.tagline,s.color,s.photo,s.opens,s.closes,s.off_days,${CLOSED} paused,(SELECT count(*) FROM products p WHERE p.store_id=s.id) items FROM stores s WHERE corner_id=? AND ${JOINED} AND EXISTS(SELECT 1 FROM products WHERE store_id=s.id) ORDER BY paused,s.id`, c).sort((a, b) => Number(!!a.paused) - Number(!!b.paused) || Number(!!a.later) - Number(!!b.later));
export const byCategory = (c: number, cat: string) => sizes(openFirst(all<Product>(`${PRODUCT_SQL} WHERE s.corner_id=? AND ${JOINED} AND p.cat=? ORDER BY ${SELLABLE},p.id`, c, cat)));
export const rowsOfStore = (id: number) => all<Product>(`${PRODUCT_SQL} WHERE p.store_id=? ORDER BY p.id`, id);
export const byStore = (id: number) => sizes(all<Product>(`${PRODUCT_SQL} WHERE p.store_id=? ORDER BY ${SELLABLE},p.id`, id));
/** Everything a shopper can buy right now, each item once: from a shop that is open if there is one, then the cheapest. */
export const onSale = (c: number) => {
  const seen = new Map<string, Product>();
  for (const p of sizes(all<Product>(`${PRODUCT_SQL} WHERE s.corner_id=? AND NOT ${CLOSED} AND p.in_stock=1 ORDER BY p.id`, c))) {
    const k = p.master_id ?? "p" + p.id, was = seen.get(k);
    if (!was || rank(p) < rank(was) || (rank(p) === rank(was) && p.price < was.price)) seen.set(k, p);
  }
  return openFirst([...seen.values()]);
};
/** Sizes of one product in one store share a card. */
export function sizes(rows: Product[]): Product[] {
  const by = new Map<string, Product[]>();
  for (const p of rows) { const k = p.store_id + "|" + p.name.toLowerCase(); by.get(k)?.push(p) ?? by.set(k, [p]); }
  return [...by.values()].map((l) => (l.length > 1 ? { ...l[0], options: l } : l[0]));
}
export const product = (c: number, id: number) => all<Product>(`${PRODUCT_SQL} WHERE s.corner_id=? AND ${JOINED} AND p.id=?`, c, id)[0];
export const byIds = (c: number, ids: number[]) => {
  if (!ids.length) return [];
  const rows = all<Product>(`${PRODUCT_SQL} WHERE s.corner_id=? AND ${JOINED} AND p.id IN (${ids.map(() => "?").join(",")})`, c, ...ids);
  return ids.map((i) => rows.find((r) => r.id === i)).filter((x): x is Product => !!x);
};
/** What this shopper has bought before, most often first. */
export const boughtBefore = (c: number, customer: string | null) => (customer ? all<Product>(`${PRODUCT_SQL} JOIN (SELECT i.product_id pid,count(*) n,max(o.id) last FROM order_items i JOIN order_stores x ON x.id=i.order_store_id JOIN orders o ON o.id=x.order_id WHERE o.customer=? AND o.status<>'cancelled' GROUP BY pid) b ON b.pid=p.id WHERE s.corner_id=? AND NOT ${CLOSED} AND p.in_stock=1 ORDER BY b.n DESC,b.last DESC LIMIT 12`, customer, c) : []);
export function search(c: number, q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return [];
  const like = words.map((w) => "%" + w.replace(/[%_\\]/g, "\\$&") + "%");
  const cond = words.map(() => "replace(lower(p.name||' '||p.words||' '||p.sub||' '||s.name),'''','') LIKE ? ESCAPE '\\'").join(" AND ");
  return sizes(openFirst(all<Product>(`${PRODUCT_SQL} WHERE s.corner_id=? AND ${JOINED} AND ${cond} ORDER BY ${SELLABLE}, lower(p.name) LIKE ? ESCAPE '\\' DESC, p.id LIMIT 120`, c, ...like.map((l) => l.replace(/'/g, "")), like[0].slice(1))));
}
