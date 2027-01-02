import { all } from "./db";
import { laterOf, type Hours } from "./hours";
import { feeState } from "./money";
/** Every shop with the one thing that decides whether shoppers see it, in plain words for Admin. */
export function shopStates(id?: number) {
  type Row = Hours & { id: number; corner_id: number; corner: string; name: string; cat: string; listed: number; paused: number; items: number; ends: number | null; staff: number | null };
  return all<Row>(`SELECT s.id,s.corner_id,c.name corner,s.name,s.cat,s.listed,s.paused,s.opens,s.closes,s.off_days,(SELECT count(*) FROM products WHERE store_id=s.id) items,
    (SELECT max(ends) FROM store_fees WHERE store_id=s.id AND voided_at IS NULL) ends,(SELECT id FROM staff WHERE role='store' AND ref_id=s.id) staff
    FROM stores s JOIN corners c ON c.id=s.corner_id WHERE ?1 IS NULL OR s.id=?1 ORDER BY s.cat,s.id`, id ?? null).map((s) => {
    const fee = feeState(s.ends).state, shown = !!s.listed && fee !== "never" && s.items > 0;
    const state = !s.listed ? "Waiting for your approval" : fee === "never" ? "Approved. Shows after its first fee" : !s.items ? "Approved. Shows after it adds products" : fee === "closed" ? "Closed, fee unpaid" : s.paused ? "Paused by the shop" : laterOf(s) ?? "Open";
    return { ...s, fee, shown, state };
  });
}
