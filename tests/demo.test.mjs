import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.DATABASE_FILE = join(mkdtempSync(join(tmpdir(), "nc-")), "t.db");
const { all, get, run } = await import("../lib/db.ts"), X = await import("../lib/demo.ts"), D = await import("../lib/data.ts"), M = await import("../lib/money.ts"), O = await import("../lib/orders.ts"), SH = await import("../lib/shops.ts"), { CATEGORIES, MASTER } = await import("../lib/catalog.ts");
const n = (sql, ...p) => get("SELECT count(*) n FROM " + sql, ...p).n, realFees = n("store_fees"), realShops = n("stores"), realItems = n("products");
X.firstDemo();
const c = get("SELECT * FROM corners WHERE demo=1"), side = () => SH.shopStates().filter((s) => s.demo);

test("the demo has 30 live shops, every category and every product", () => {
  assert.equal(c.status, "live"); assert.equal(c.pins, '["000000"]');
  assert.equal(D.storesIn(c.id).length, 30); assert.equal(side().filter((s) => s.waiting).length, 2);
  assert.deepEqual(new Set(D.storesIn(c.id).map((s) => s.cat)), new Set(CATEGORIES.map((k) => k.key)));
  const live = all("SELECT p.master_id m FROM products p JOIN stores s ON s.id=p.store_id WHERE s.corner_id=? AND s.listed=1", c.id).map((x) => x.m);
  assert.equal(live.length, MASTER.length); assert.equal(new Set(live).size, MASTER.length);
  for (const k of CATEGORIES) assert.ok(D.byCategory(c.id, k.key).length, k.key);
});
test("demo payments are marked as demo and real receipt numbers don't move", () => {
  const ids = all("SELECT f.id FROM store_fees f JOIN stores s ON s.id=f.store_id WHERE s.corner_id=?", c.id).map((f) => f.id);
  assert.equal(ids.length, 32); assert.ok(ids.every((i) => i < 0)); assert.equal(M.receiptNo(-7), "DEMO-0007");
  const real = get("SELECT id FROM stores WHERE slug='fresh-basket'").id, before = get("SELECT max(id) i FROM store_fees").i; assert.equal(M.recordFee(real, "cash", ""), before + 1); M.voidFee(before + 1);
  assert.equal(M.feeOf(D.storesIn(c.id)[0].id).state, "ok"); assert.equal(M.feeOf(side().find((s) => s.waiting).id).state, "waiting");
});
test("a demo order goes all the way, and stays out of real money", () => {
  const shops = D.storesIn(c.id).slice(0, 2), bag = Object.fromEntries(shops.map((s) => [get("SELECT id FROM products WHERE store_id=? ORDER BY price DESC", s.id).id, 2])), q = O.priceBag(c.id, bag);
  const code = O.placeOrder({ customer: "me", cornerId: c.id, bag, expected: q.total, name: "Visitor", phone: "9876543210", address: "House 1, Demo Street", note: "", pay: "upi" }), o = get("SELECT * FROM orders WHERE code=?", code), r = get("SELECT id FROM runners WHERE corner_id=?", c.id).id;
  for (const p of O.partsOf(o.id)) { O.storeStep(p.id, p.store_id, "accepted"); O.storeStep(p.id, p.store_id, "ready"); O.pickUp(p.id, r); }
  O.deliver(o.id, r, o.otp, "upi"); assert.equal(get("SELECT status FROM orders WHERE id=?", o.id).status, "delivered");
  assert.equal(M.upiToCheck().length, 0); assert.equal(M.upiToCheck(1).length, 1);
  M.payStore(shops[0].id, M.payoutsDue(shops[0].id)[0].sales, "cash", ""); run("INSERT INTO swaps(order_item_id,store_id) SELECT min(id),? FROM order_items", shops[0].id); run("INSERT INTO questions(store_id,body) VALUES(?,'Hi')", shops[0].id); M.setPayTo(shops[0].id, { way: "upi", name: "Demo", upi: "demo@okbank" });
});
test("starting again or removing it touches only the demo", () => {
  const old = c.id; X.makeDemo();
  const now = get("SELECT id FROM corners WHERE demo=1").id; assert.equal(n("orders"), 0); assert.equal(D.storesIn(now).length, 30); assert.equal(n("corners WHERE demo=1"), 1); void old;
  X.removeDemo(); X.firstDemo(); // removed by Admin: a restart must not bring it back
  assert.equal(X.hasDemo(), false); assert.deepEqual([n("stores"), n("products"), n("store_fees")], [realShops, realItems, realFees + 1]); assert.equal(n("staff WHERE username LIKE '000%' OR username='demo-runner'"), 0);
});
