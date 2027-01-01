import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac } from "node:crypto";
process.env.DATABASE_FILE = join(mkdtempSync(join(tmpdir(), "nc-")), "t.db");
const { all, get, run } = await import("../lib/db.ts");
const O = await import("../lib/orders.ts");
const S = await import("../lib/services.ts");
const { deliverySlot, RULES } = await import("../lib/config.ts");
const { storeMonth, monthStart } = await import("../lib/money.ts");

// Fixed prices, so changing the catalogue never breaks these tests.
for (const [slug, name, mrp, price] of [["fresh-basket", "Basmati Rice", 165, 148], ["fresh-basket", "Yellow Lentils", 90, 82], ["green-cart", "Garden Tomatoes", 32, 26], ["green-cart", "Garden Lemons", 40, 32]])
  run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words) SELECT id,cat,'Test',?,'1 kg',?,?,'box',color,'' FROM stores WHERE slug=?", name, mrp, price, slug);

const pid = (n) => get("SELECT id FROM products WHERE name=?", n).id;
const base = (bag, expected, x = {}) => ({ customer: "me", cornerId: 1, bag, expected, name: "Test Shopper", phone: "9876543210", address: "House 1, Test Street", note: "", pay: "cash", ...x });
const place = (bag, x) => get("SELECT * FROM orders WHERE code=?", O.placeOrder(base(bag, O.priceBag(1, bag).total, x)));
const order = (id) => get("SELECT * FROM orders WHERE id=?", id);

test("a Corner opens with 15 stores and 15 filled Spots", () => {
  assert.equal(get("SELECT count(*) n FROM stores WHERE corner_id=1").n, 15);
  assert.equal(get("SELECT count(*) n FROM spots WHERE corner_id=1 AND store_id IS NOT NULL").n, 15);
  assert.equal(get("SELECT count(*) n FROM products WHERE price>mrp").n, 0);
});
test("one Bag, two stores, one delivery", () => {
  const o = place({ [pid("Garden Tomatoes")]: 2, [pid("Basmati Rice")]: 1 });
  assert.equal(o.subtotal, 26 * 2 + 148); assert.equal(o.fee, 20); assert.equal(o.total, 220);
  const parts = O.partsOf(o.id); assert.equal(parts.length, 2);
  assert.throws(() => O.pickUp(parts[0].id, 1), /not finished packing/);
  for (const p of parts) { O.storeStep(p.id, p.store_id, "accepted"); O.storeStep(p.id, p.store_id, "ready"); }
  O.pickUp(parts[0].id, 1); assert.equal(order(o.id).status, "packing");
  assert.throws(() => O.deliver(o.id, 1, o.otp), /not out for delivery/);
  O.pickUp(parts[1].id, 1); assert.equal(order(o.id).status, "on_the_way");
  assert.throws(() => O.deliver(o.id, 1, "0000"), /does not match/); assert.equal(order(o.id).otp_tries, 1);
  assert.throws(() => O.deliver(o.id, 1, o.otp), /how the customer paid/);
  O.deliver(o.id, 1, o.otp, "cash"); assert.equal(order(o.id).status, "delivered");
  assert.throws(() => O.cancelByAdmin(o.id), /closed/);
  const m = storeMonth(1); assert.equal(m.reduce((t, s) => t + s.sales, 0), o.subtotal); assert.equal(m.reduce((t, s) => t + s.orders, 0), 2);
});
test("five wrong codes lock the delivery", () => {
  const o = place({ [pid("Basmati Rice")]: 1 }), p = O.partsOf(o.id)[0];
  O.storeStep(p.id, p.store_id, "accepted"); O.storeStep(p.id, p.store_id, "ready"); O.pickUp(p.id, 1);
  for (let i = 0; i < 5; i++) assert.throws(() => O.deliver(o.id, 1, "0000"));
  assert.throws(() => O.deliver(o.id, 1, o.otp), /Too many/);
});
test("bad orders are refused", () => {
  const rice = { [pid("Basmati Rice")]: 1 };
  assert.throws(() => O.placeOrder(base(rice, 1)), /price changed/);
  assert.throws(() => O.placeOrder(base({ [pid("Garden Lemons")]: 1 }, 52)), /minimum/);
  assert.throws(() => O.placeOrder(base({}, 0)), /empty/);
  assert.throws(() => O.placeOrder(base({ [pid("Basmati Rice")]: -3 }, 0)), /empty/);
  assert.throws(() => O.placeOrder(base(rice, 168, { phone: "12345" })), /mobile/);
  assert.throws(() => O.placeOrder(base(rice, 168, { cornerId: 2 })), /not open/);
  assert.equal(O.priceBag(1, { [pid("Basmati Rice")]: 999 }).lines[0].qty, 12);
});
test("a sold-out item lowers the bill and never raises delivery", () => {
  const o = place({ [pid("Basmati Rice")]: 1, [pid("Yellow Lentils")]: 1 }), p = O.partsOf(o.id)[0];
  const lentils = p.items.find((i) => i.name === "Yellow Lentils");
  assert.throws(() => O.itemUnavailable(lentils.id, p.store_id + 1), /not found/);
  O.itemUnavailable(lentils.id, p.store_id);
  assert.equal(order(o.id).total, 168); assert.equal(order(o.id).fee, 20);
  assert.equal(get("SELECT in_stock s FROM products WHERE name='Yellow Lentils'").s, 0);
  O.itemUnavailable(p.items.find((i) => i.name === "Basmati Rice").id, p.store_id);
  assert.equal(order(o.id).status, "cancelled"); assert.equal(order(o.id).total, 0);
  run("UPDATE products SET in_stock=1");
});
test("one store saying no does not block the others", () => {
  const o = place({ [pid("Basmati Rice")]: 1, [pid("Red Apples")]: 1 }), [a, b] = O.partsOf(o.id);
  O.storeStep(a.id, a.store_id, "rejected"); assert.equal(order(o.id).total, b.subtotal + 20);
  O.storeStep(b.id, b.store_id, "accepted"); O.storeStep(b.id, b.store_id, "ready"); O.pickUp(b.id, 1);
  assert.equal(order(o.id).status, "on_the_way");
});
test("shoppers cancel only their own order, only before packing", () => {
  const o = place({ [pid("Basmati Rice")]: 1 }), p = O.partsOf(o.id)[0];
  assert.throws(() => O.cancelByCustomer(o.code, "someone else"), /not found/);
  assert.throws(() => O.storeStep(p.id, p.store_id + 1, "accepted"), /not found/);
  O.storeStep(p.id, p.store_id, "accepted");
  assert.throws(() => O.cancelByCustomer(o.code, "me"), /already started/);
});
test("a Runner from another Corner cannot collect", () => {
  run("INSERT INTO runners(id,corner_id,name) VALUES(9,2,'Other')");
  const o = place({ [pid("Basmati Rice")]: 1 }), p = O.partsOf(o.id)[0];
  O.storeStep(p.id, p.store_id, "accepted"); O.storeStep(p.id, p.store_id, "ready");
  assert.throws(() => O.pickUp(p.id, 9), /not found/);
});
test("delivery hours, the delivery charge and month follow India time", () => {
  assert.equal(deliverySlot(Date.parse("2027-01-01T08:00:00+05:30")).live, true);
  assert.equal(deliverySlot(Date.parse("2027-01-01T22:00:00+05:30")).label, "Tomorrow, 8–10 am");
  assert.equal(deliverySlot(Date.parse("2027-01-01T00:30:00+05:30")).label, "Today, 8–10 am");
  assert.equal(RULES.deliveryFee, 20);
  assert.equal(monthStart(Date.parse("2027-01-01T01:00:00+05:30")), Date.parse("2027-01-01T00:00:00+05:30"));
});
test("services stay off without keys, and payment signatures are checked", async () => {
  assert.equal(S.otpRequired(), false); assert.equal(await S.geocode("anywhere"), null);
  const sig = createHmac("sha256", "k").update("o|p").digest("hex");
  assert.equal(S.paymentSignatureOk("o", "p", sig, "k"), true); assert.equal(S.paymentSignatureOk("o", "x", sig, "k"), false); assert.equal(S.paymentSignatureOk("o", "p", "zz", "k"), false);
});
