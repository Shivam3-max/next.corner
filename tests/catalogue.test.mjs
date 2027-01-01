import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.DATABASE_FILE = join(mkdtempSync(join(tmpdir(), "nc-cat-")), "t.db");
const { all, get, run } = await import("../lib/db.ts");
const { MASTER, CATEGORIES, STORES } = await import("../lib/catalog.ts");
const R = await import("../lib/ready.ts");
const D = await import("../lib/data.ts");
const H = await import("../lib/home.ts");
const pic = (x) => existsSync(join("public/pics", x + ".webp"));

test("every catalogue item has a photo, a real category and a fair price", () => {
  assert.equal(new Set(MASTER.map((m) => m.id)).size, MASTER.length);
  for (const m of MASTER) {
    assert.ok(pic(m.pic), "no photo: " + m.pic); assert.ok(CATEGORIES.some((c) => c.key === m.cat), m.id);
    assert.ok(Number.isInteger(m.price) && Number.isInteger(m.mrp) && m.price > 0 && m.price <= m.mrp, m.id); assert.ok(STORES.some((s) => s.slug === m.store), m.id); assert.ok(m.name.length <= 60 && m.unit.length <= 30, m.id);
  }
});
test("banners, tabs, brands and groups only use photos and shelves that exist", () => {
  const arts = new Set(MASTER.map((m) => m.pic)), subs = new Set(MASTER.map((m) => m.cat + "|" + m.sub)), bad = [];
  for (const x of [...H.TABS, ...H.BANNERS]) for (const p of x.pics) if (!arts.has(p)) bad.push(x.title + ": " + p);
  for (const b of H.BRANDS) for (const p of b.slice(2)) if (!arts.has(p)) bad.push(b[0] + ": " + p);
  for (const c of CATEGORIES) for (const p of c.pics) if (!pic(p)) bad.push(c.key + ": " + p);
  for (const [, l] of H.GROUPS) for (const [, c, s] of l) if (!subs.has(c + "|" + s)) bad.push(c + "/" + s);
  for (const b of H.BANNERS) { const u = new URL(b.href, "http://x"), q = u.searchParams.get("q"), s = u.searchParams.get("sub"); if (q && D.search(1, q).length < 3) bad.push("empty search " + q); if (s && !subs.has(u.pathname.split("/")[2] + "|" + s)) bad.push("no shelf " + b.href); }
  assert.deepEqual(bad, []);
});
test("a new shop lists ticked products once, at its own prices", () => {
  const id = Number(run("INSERT INTO stores(corner_id,slug,name,cat,tagline,color) VALUES(1,'new-shop','New Shop','grocery','','#000')").lastInsertRowid), [a, b] = MASTER;
  assert.equal(R.listReady(id, [{ id: a.id, mrp: a.mrp + 10, price: a.mrp + 5 }, { id: b.id, mrp: b.mrp, price: b.price }]), 2);
  const p = get("SELECT * FROM products WHERE store_id=? AND master_id=?", id, a.id);
  assert.deepEqual([p.mrp, p.price, p.art, p.cat, p.in_stock], [a.mrp + 10, a.mrp + 5, a.pic, a.cat, 1]);
  assert.equal(R.listReady(id, [{ id: a.id, mrp: 99, price: 9 }]), 0); assert.deepEqual(R.listedIds(id).sort(), [a.id, b.id].sort());
  const no = (x, re) => assert.throws(() => R.listReady(id, x), re);
  no([], /at least one/); no([{ id: "nope", mrp: 1, price: 1 }], /no longer/); no([{ id: MASTER[3].id, mrp: 10, price: 12 }], /above the MRP/); no([{ id: MASTER[3].id, mrp: 10.5, price: 1 }], /whole rupees/);
  no([{ id: MASTER[4].id, mrp: 9, price: 9 }, { id: "nope", mrp: 1, price: 1 }], /no longer/); assert.equal(all("SELECT id FROM products WHERE store_id=?", id).length, 2);
});
test("sizes share a card, and the same item from two shops shows once at the lower price", () => {
  const onion = D.onSale(1).filter((p) => p.name === "Red Onions"); assert.equal(onion.length, 1); assert.equal(onion[0].options.length, 2);
  const ids = D.onSale(1).map((p) => p.master_id); assert.equal(new Set(ids).size, ids.length);
});
test("every shelf comes up once in the endless feed", () => {
  const l = H.blocks(D.onSale(1)); assert.equal(new Set(l.map((b) => b.cat + b.sub)).size, l.length); assert.equal(l.reduce((t, b) => t + b.items.length, 0), D.onSale(1).length);
  for (const t of H.TABS) assert.ok(D.onSale(1).some((p) => H.inTab(t, p)), t.key);
  for (const p of D.onSale(1)) assert.ok(H.TABS.slice(1).some((t) => H.inTab(t, p)), p.name);
});

test("a shop adds, corrects and removes its own product, and nobody else's", async () => {
  const { priceBag } = await import("../lib/orders.ts"), shop = get("SELECT id,corner_id c FROM stores WHERE slug='fresh-basket'"), other = get("SELECT id FROM stores WHERE slug='green-cart'").id;
  const f = { name: "  Mango   Pickle ", unit: "500 g", mrp: 200, price: 180, in_stock: true }, id = R.putProduct(shop.id, f), row = () => get("SELECT * FROM products WHERE id=?", id);
  assert.deepEqual([row().name, row().sub, row().store_id], ["Mango Pickle", "More", shop.id]);
  assert.throws(() => R.putProduct(shop.id, f), /already/); assert.throws(() => R.putProduct(shop.id, { ...f, unit: "1 kg", price: 201 }), /MRP/);
  assert.throws(() => R.putProduct(shop.id, { id, price: 210, in_stock: true }), /Press Edit/);
  R.putProduct(shop.id, { ...f, id, mrp: 250, price: 210, name: "Lime Pickle" }); assert.deepEqual([row().name, row().mrp, row().price], ["Lime Pickle", 250, 210]);
  assert.throws(() => R.putProduct(other, { ...f, id }), /not found/); assert.throws(() => R.dropProduct(other, id), /not found/);
  assert.equal(priceBag(shop.c, { [id]: 1 }).lines.length, 1); R.dropProduct(shop.id, id);
  assert.equal(priceBag(shop.c, { [id]: 1 }).lines.length, 0); assert.equal(D.rowsOfStore(shop.id).some((p) => p.id === id), false);
  assert.ok(R.putProduct(shop.id, { ...f, name: "Lime Pickle" }) > id, "a removed product's number is never reused");
});
