import { CATEGORIES, MASTER } from "./catalog";
import { all, run, tx } from "./db";
import { UserError } from "./orders";

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** A product typed by hand or by Excel gets our photo when the name matches the catalogue. */
export const readyPic = (name: string) => MASTER.find((m) => plain(m.name) === plain(name))?.pic ?? "box";

export type Pick = { id: string; mrp: number; price: number };
export function listReady(storeId: number, picks: Pick[]): number {
  if (!Array.isArray(picks) || !picks.length) throw new UserError("Tick at least one product.");
  if (picks.length > 1000) throw new UserError("Please add up to 1,000 products at a time.");
  return tx(() => {
    const have = all<{ master_id: string | null; k: string }>("SELECT master_id,lower(name||'|'||unit) k FROM products WHERE store_id=?", storeId);
    const ids = new Set(have.map((h) => h.master_id)), names = new Set(have.map((h) => h.k));
    let n = 0;
    for (const p of picks) {
      const m = MASTER.find((x) => x.id === p?.id), mrp = Number(p?.mrp), price = Number(p?.price);
      if (!m) throw new UserError("One of these products is no longer in the catalogue. Refresh and try again.");
      if (!Number.isInteger(mrp) || !Number.isInteger(price) || price < 1 || mrp > 100000) throw new UserError(`${m.name}: use whole rupees.`);
      if (price > mrp) throw new UserError(`${m.name}: your price can't be above the MRP.`);
      const key = (m.name + "|" + m.unit).toLowerCase();
      if (ids.has(m.id) || names.has(key)) continue;
      ids.add(m.id); names.add(key);
      run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words,master_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)", storeId, m.cat, m.sub, m.name, m.unit, mrp, price, m.pic, CATEGORIES.find((c) => c.key === m.cat)!.color, m.words, m.id);
      n++;
    }
    return n;
  });
}
/** Catalogue items a shop already has, by link or by the same name and size. */
export function listedIds(storeId: number): string[] {
  const rows = all<{ master_id: string | null; k: string }>("SELECT master_id,lower(name||'|'||unit) k FROM products WHERE store_id=?", storeId), ids = new Set(rows.map((r) => r.master_id)), names = new Set(rows.map((r) => r.k));
  return MASTER.filter((m) => ids.has(m.id) || names.has((m.name + "|" + m.unit).toLowerCase())).map((m) => m.id);
}
