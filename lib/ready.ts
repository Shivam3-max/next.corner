import { CATEGORIES, MASTER } from "./catalog";
import { all, get, run, tx } from "./db";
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
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** Adds one product by hand, or changes one. Returns its ID. */
export function putProduct(storeId: number, f: { id?: number; name?: string; unit?: string; mrp?: number; price: number; in_stock: boolean; sub?: string }): number {
  const price = Number(f.price), id = Number(f.id) || 0, on = f.in_stock ? 1 : 0;
  if (!Number.isInteger(price) || price < 1 || price > 100000) throw new UserError("Enter a price in whole rupees.");
  const now = id ? get<{ name: string; mrp: number; art: string; master_id: string | null }>("SELECT name,mrp,art,master_id FROM products WHERE id=? AND store_id=?", id, storeId) : undefined;
  if (id && !now) throw new UserError("Product not found.");
  if (now && f.name === undefined) {
    if (price > now.mrp) throw new UserError(`Price can't be above the MRP of ₹${now.mrp}. Press Edit to change the MRP.`);
    run("UPDATE products SET price=?,in_stock=? WHERE id=?", price, on, id); return id;
  }
  const name = clean(f.name, 60), unit = clean(f.unit, 30), sub = clean(f.sub, 30) || "More", mrp = Number(f.mrp);
  if (name.length < 2 || !unit) throw new UserError("Enter the product name and size.");
  if (!Number.isInteger(mrp) || mrp < price || mrp > 100000) throw new UserError("MRP must be the same as or above your price.");
  if (get("SELECT 1 x FROM products WHERE store_id=? AND id<>? AND lower(name)=lower(?) AND lower(unit)=lower(?)", storeId, id, name, unit)) throw new UserError("You already have this product in this size.");
  if (now) {
    // A new name may mean a different item, so its old catalogue picture and link no longer count.
    const same = plain(now.name) === plain(name);
    run("UPDATE products SET name=?,unit=?,sub=?,mrp=?,price=?,in_stock=?,art=?,master_id=? WHERE id=?", name, unit, sub, mrp, price, on, same ? now.art : readyPic(name), same ? now.master_id : null, id); return id;
  }
  const st = get<{ cat: string; color: string }>("SELECT cat,color FROM stores WHERE id=?", storeId)!;
  return Number(run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words,in_stock) VALUES(?,?,?,?,?,?,?,?,?,'',?)", storeId, st.cat, sub, name, unit, mrp, price, readyPic(name), st.color, on).lastInsertRowid);
}
/** The row stays without a shop, so old orders keep their photo and its number is never given to another product. */
export function dropProduct(storeId: number, id: number) {
  if (!run("UPDATE products SET store_id=NULL,in_stock=0 WHERE id=? AND store_id=?", id, storeId).changes) throw new UserError("Product not found.");
}
