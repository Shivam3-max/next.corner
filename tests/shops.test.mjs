import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
const dir = mkdtempSync(join(tmpdir(), "nc-"));
process.env.DATABASE_FILE = join(dir, "t.db");

// A database from before hours and approval existed, with one shop already selling.
const old = new DatabaseSync(process.env.DATABASE_FILE);
old.exec(`CREATE TABLE corners(id INTEGER PRIMARY KEY, slug TEXT UNIQUE, name TEXT, city TEXT, pins TEXT, aliases TEXT, lat REAL, lng REAL, radius_m INTEGER, status TEXT);
CREATE TABLE stores(id INTEGER PRIMARY KEY, corner_id INTEGER REFERENCES corners(id), slug TEXT UNIQUE, name TEXT, cat TEXT, tagline TEXT, color TEXT, phone TEXT, paused INTEGER DEFAULT 0);
CREATE TABLE spots(id INTEGER PRIMARY KEY, corner_id INTEGER REFERENCES corners(id), cat TEXT, store_id INTEGER REFERENCES stores(id));
CREATE TABLE staff(id INTEGER PRIMARY KEY, role TEXT, ref_id INTEGER, username TEXT UNIQUE, pass TEXT);
INSERT INTO corners VALUES(1,'a','A Corner','Town','["160023"]','a',30.74,76.76,1200,'live');
INSERT INTO stores VALUES(1,1,'old-shop','Old Shop','grocery','','#000',NULL,0);
INSERT INTO spots VALUES(1,1,'grocery',1);
INSERT INTO staff VALUES(1,'store',1,'old-shop','x')`);
old.close();

const { all, get, run } = await import("../lib/db.ts");
const O = await import("../lib/orders.ts"), D = await import("../lib/data.ts"), H = await import("../lib/hours.ts"), SH = await import("../lib/shops.ts"), M = await import("../lib/money.ts"), { shopStates } = SH;
const at = (s) => Date.parse(s + ":00+05:30"), real = Date.now;
/** Runs something as if it were this time in India. 4 January 2027 is a Monday. */
const when = (s, fn) => { Date.now = () => at(s); try { return fn(); } finally { Date.now = real; } };
const shop = (name, x = {}) => {
  const id = Number(run("INSERT INTO stores(corner_id,slug,name,cat,tagline,color,listed,opens,closes,off_days) VALUES(1,?,?,?,'','#000',?,?,?,?)", name, name, x.cat ?? "grocery", x.listed ?? 1, x.opens ?? null, x.closes ?? null, x.off ?? null).lastInsertRowid);
  if (x.fee !== 0) run("INSERT INTO store_fees(store_id,amount,method,ref,starts,ends,created_at) VALUES(?,1999,'cash','',0,?,0)", id, at("2030-01-01T00:00"));
  const pid = Number(run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words) VALUES(?,?,'Test',?,'1 kg',200,150,'box','#000','')", id, x.cat ?? "grocery", name + " item").lastInsertRowid);
  return { id, pid };
};
const order = (bag, slot) => O.placeOrder({ customer: "me", cornerId: 1, bag, expected: O.priceBag(1, bag).total, slot, name: "Test", phone: "9876543210", address: "House 1, Test Street", note: "", pay: "cash" });
const h = (opens, closes, off_days = null) => ({ opens, closes, off_days });

test("an older database upgrades, and its shops stay approved with our usual hours", () => {
  const s = get("SELECT * FROM stores WHERE id=1");
  assert.equal(s.listed, 1); assert.equal(s.opens, null); assert.equal(get("SELECT count(*) n FROM spots").n, 1);
});
test("one Corner holds 40 shops, many of the same kind", () => {
  for (let i = 0; i < 40; i++) shop("many-" + i);
  const seen = D.storesIn(1).filter((s) => s.slug.startsWith("many-"));
  assert.equal(seen.length, 40); assert.ok(seen.every((s) => s.cat === "grocery" && !s.paused));
});
test("a shop Admin has not approved is invisible and can't be ordered from", () => {
  const { id, pid } = shop("secret", { listed: 0 });
  const look = () => [D.storesIn(1).some((s) => s.id === id), !!D.product(1, pid), D.byIds(1, [pid]).length, D.byCategory(1, "grocery").some((p) => p.store_id === id), D.onSale(1).some((p) => p.store_id === id), D.search(1, "secret").length > 0];
  when("2027-01-04T12:00", () => {
    assert.deepEqual(look(), [false, false, 0, false, false, false]);
    assert.throws(() => order({ [pid]: 1 }), /closed/);
    run("UPDATE stores SET listed=1 WHERE id=?", id);
    assert.deepEqual(look(), [true, true, 1, true, true, true]);
    assert.match(order({ [pid]: 1 }), /^NC/);
  });
});
test("approval does not skip the first fee", () => {
  const { id } = shop("unpaid", { fee: 0 });
  assert.ok(!D.storesIn(1).some((s) => s.id === id));
  assert.match(shopStates(id)[0].state, /first fee/);
});
test("the next delivery follows the shop's hours", () => {
  const ten6 = h(600, 1080), slot = (x, t) => H.slotFor([x], at(t))?.label;
  assert.equal(slot(ten6, "2027-01-04T09:59"), "Today, 10 am–12 pm");
  assert.equal(slot(ten6, "2027-01-04T10:00"), "15–30 min");
  assert.equal(slot(ten6, "2027-01-04T17:59"), "15–30 min");
  assert.equal(slot(ten6, "2027-01-04T18:00"), "Tomorrow, 10 am–12 pm");
  assert.equal(slot(h(600, 1080, "2"), "2027-01-04T18:00"), "Wednesday, 10 am–12 pm");
  assert.equal(slot(h(null, null, "0"), "2027-01-02T22:30"), "Monday, 8–10 am");
  assert.equal(slot(h(360, 1439), "2027-01-04T07:00"), "Today, 8–10 am"); // we deliver from 8
  assert.equal(slot(h(600, 660), "2027-01-04T09:00"), "Today, 10–11 am");
  assert.equal(H.slotFor([ten6], at("2027-01-04T18:00")).dated, "Tue 5 Jan, 10 am–12 pm");
});
test("shop labels are short and true", () => {
  const ten6 = h(600, 1080);
  assert.equal(H.laterOf(ten6, at("2027-01-04T09:00")), "Opens 10 am");
  assert.equal(H.laterOf(ten6, at("2027-01-04T19:00")), "Opens 10 am tomorrow");
  assert.equal(H.laterOf(h(600, 1080, "2"), at("2027-01-04T19:00")), "Opens 10 am on Wednesday");
  assert.equal(H.laterOf(ten6, at("2027-01-04T12:00")), null);
  assert.equal(H.laterOf(h(null, null), at("2027-01-04T23:00")), null); // everyone is shut then, the header says so
  assert.equal(H.orderBefore(ten6, at("2027-01-04T12:00")), "Order before 6 pm");
  assert.equal(H.orderBefore(h(null, null), at("2027-01-04T12:00")), null);
  assert.equal(H.hoursText(h(570, 1230, "0")), "9:30 am–8:30 pm, closed Sunday");
});
test("a Bag waits for the last shop to open, and says so", () => {
  const a = shop("all-day"), b = shop("late", { opens: 660, closes: 1080 });
  when("2027-01-04T09:00", () => {
    const q = O.priceBag(1, { [a.pid]: 1, [b.pid]: 1 });
    assert.equal(q.slot.label, "Today, 11 am–1 pm"); assert.deepEqual(q.later.map((l) => l.id), [b.id]);
    assert.equal(O.priceBag(1, { [a.pid]: 1 }).slot.live, true);
    const code = order({ [a.pid]: 1, [b.pid]: 1 }, q.slot.label);
    assert.equal(get("SELECT slot FROM orders WHERE code=?", code).slot, "Mon 4 Jan, 11 am–1 pm");
  });
});
test("a shop closing during checkout never surprises the shopper", () => {
  const { pid } = shop("closing", { opens: 600, closes: 1080 });
  const seen = when("2027-01-04T17:59", () => O.priceBag(1, { [pid]: 1 }).slot.label);
  when("2027-01-04T18:01", () => assert.throws(() => order({ [pid]: 1 }, seen), /delivery time changed/));
});
test("shops that are never open together can't share a Bag", () => {
  const a = shop("morning", { opens: 480, closes: 720 }), b = shop("evening", { opens: 960, closes: 1260 });
  when("2027-01-04T10:00", () => { assert.equal(O.priceBag(1, { [a.pid]: 1, [b.pid]: 1 }).slot, null); assert.throws(() => order({ [a.pid]: 1, [b.pid]: 1 }), /separately/); });
});
test("open shops come first", () => {
  shop("shut-food", { cat: "bakery", opens: 960 , closes: 1260 }); shop("open-food", { cat: "bakery" });
  when("2027-01-04T10:00", () => assert.deepEqual(D.byCategory(1, "bakery").map((p) => p.store_name), ["open-food", "shut-food"]));
});
test("wrong hours are refused in plain words", () => {
  const r = (opens, closes, off = []) => H.readHours({ opens, closes, off });
  assert.deepEqual(r("10:00", "18:30", [0]), h(600, 1110, "0")); assert.deepEqual(r("", ""), h(null, null));
  assert.match(r("10:00", ""), /both/); assert.match(r("18:00", "10:00"), /after/); assert.match(r("05:00", "08:30"), /hour/);
  assert.match(r("10:00", "18:00", [0, 1, 2, 3, 4, 5, 6]), /one day/); assert.match(r("25:00", "26:00"), /both/);
});
const mine = (x = {}) => SH.createShop({ cornerId: 1, shop: "My Shop", owner: "Asha", phone: "9811111111", cat: "grocery", passcode: "green-door-9", ...x });
test("a shop sets up, pays, sends its request last, and shows only after approval", () => {
  const id = get("SELECT ref_id r FROM staff WHERE id=?", mine()).r, st = () => shopStates(id)[0], seen = () => D.storesIn(1).some((s) => s.id === id);
  const left = () => st().left.map((x) => x.key).join();
  assert.equal(left(), "details,hours,products,fee");
  assert.throws(() => SH.sendForApproval(id), /Finish this first/); assert.throws(() => SH.approve(id), /still has to finish/);
  run("UPDATE stores SET address='SCO 1, Market' WHERE id=?", id); assert.equal(left(), "hours,products,fee");
  run("UPDATE stores SET opens=540,closes=1260 WHERE id=?", id); assert.equal(left(), "products,fee");
  run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words) VALUES(?,'grocery','Test','Setup Tea','1 kg',90,80,'box','#000','')", id); assert.equal(left(), "fee");
  assert.throws(() => SH.sendForApproval(id), /first monthly fee/);
  M.recordFee(id, "cash", ""); // a payment Admin records by hand counts the same as an online one
  assert.equal(st().state, "Ready, request not sent"); assert.throws(() => SH.approve(id), /not sent its request/); assert.equal(seen(), false);
  SH.sendForApproval(id); assert.equal(st().waiting, true); assert.equal(seen(), false);
  SH.approve(id); assert.equal(seen(), true); assert.throws(() => SH.sendForApproval(id), /already approved/);
  // hidden with a reason, fixed, sent again
  assert.throws(() => SH.sendBack(id, ""), /what the shop should fix/);
  SH.sendBack(id, "Prices are above MRP"); assert.equal(seen(), false); assert.equal(st().review_note, "Prices are above MRP"); assert.equal(st().waiting, false);
  SH.sendForApproval(id); assert.equal(st().review_note, null); SH.approve(id); assert.equal(seen(), true);
});
test("a cancelled fee or removed products stop a waiting request", () => {
  const id = get("SELECT ref_id r FROM staff WHERE id=?", mine({ phone: "9822222222" })).r;
  run("UPDATE stores SET address='SCO 2, Market',opens=540,closes=1260 WHERE id=?", id);
  run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words) VALUES(?,'grocery','Test','Tea 2','1 kg',90,80,'box','#000','')", id);
  M.recordFee(id, "cash", ""); SH.sendForApproval(id);
  run("UPDATE store_fees SET voided_at=1 WHERE store_id=?", id);
  assert.equal(shopStates(id)[0].waiting, false); assert.throws(() => SH.approve(id), /still has to finish: first monthly fee/);
});
test("one account for each mobile number, with a real passcode", () => {
  assert.throws(() => mine(), /already has a shop/); assert.throws(() => mine({ phone: "9833333333", passcode: "short" }), /8 characters/);
  assert.throws(() => mine({ phone: "9833333333", passcode: "9833333333" }), /can't contain/); assert.throws(() => mine({ phone: "9833333333", cornerId: 99 }), /where your shop is/);
  const a = mine({ phone: "9844444444" }); assert.notEqual(a, undefined); assert.equal(get("SELECT count(DISTINCT slug) n FROM stores WHERE name='My Shop'").n, 3);
});
test("the paid month starts only when the shop is approved and its Corner is open", () => {
  const ready = (phone, corner) => { const id = get("SELECT ref_id r FROM staff WHERE id=?", mine({ phone, cornerId: corner })).r; run("UPDATE stores SET address='SCO 3, Market',opens=540,closes=1260 WHERE id=?", id); run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words) VALUES(?,'grocery','Test','Wait Tea','1 kg',90,80,'box','#000','')", id); return id; };
  const fees = (id) => all("SELECT starts,ends FROM store_fees WHERE store_id=? AND voided_at IS NULL ORDER BY id", id).map((f) => [f.starts, f.ends]), span = (a, b) => [at(a + "T00:00"), at(b + "T00:00")], state = (id) => M.feeOf(id).state;
  run("INSERT INTO corners(id,slug,name,city,pins,aliases,lat,lng,radius_m,status) VALUES(2,'b','B Corner','Town','[\"160022\"]','b',30.73,76.77,1000,'soon')"); run("INSERT INTO runners(corner_id,name) VALUES(2,'Ravi')");
  // open Corner: paid on the 4th, approved on the 20th
  const a = ready("9855555551", 1);
  const paid = when("2027-01-04T12:00", () => { const f = M.recordFee(a, "cash", ""); assert.equal(state(a), "waiting"); SH.sendForApproval(a); return f; });
  assert.deepEqual(fees(a), [[null, null]]); assert.match(M.covers(get("SELECT * FROM store_fees WHERE id=?", paid)), /day the shop opens/);
  when("2027-01-20T15:00", () => { SH.approve(a); assert.equal(state(a), "ok"); assert.equal(D.storesIn(1).find((s) => s.id === a).paused, 0); });
  assert.deepEqual(fees(a), [span("2027-01-20", "2027-02-20")]);
  // hiding and approving again never restarts a month that has begun
  when("2027-01-25T15:00", () => { SH.sendBack(a, "Fix the prices"); SH.sendForApproval(a); SH.approve(a); }); assert.deepEqual(fees(a), [span("2027-01-20", "2027-02-20")]);
  // Corner not open yet: approval alone starts nothing, and two paid months run one after the other
  const b = ready("9855555552", 2), c = ready("9855555553", 2);
  assert.throws(() => SH.openCorner(2), /approved shop/);
  when("2027-01-04T12:00", () => { M.openFeeOrder("fee_b", b, 1999); M.markFeePaid("fee_b", "pay_b"); M.recordFee(b, "cash", ""); M.recordFee(c, "cash", ""); SH.sendForApproval(b); SH.approve(b); });
  assert.deepEqual(fees(b), [[null, null], [null, null]]); assert.match(shopStates(b)[0].state, /Opens with its Corner/);
  when("2027-02-01T09:00", () => SH.openCorner(2));
  assert.deepEqual(fees(b), [span("2027-02-01", "2027-03-01"), span("2027-03-01", "2027-04-01")]); assert.deepEqual(fees(c), [[null, null]]); // c is not approved
  when("2027-02-05T09:00", () => SH.openCorner(2)); assert.deepEqual(fees(b)[0], span("2027-02-01", "2027-03-01"));
  // a hidden shop whose fee ran out pays again: that month waits for approval too
  when("2027-03-10T12:00", () => { SH.sendBack(a, "Shop is shut"); M.recordFee(a, "cash", ""); assert.equal(state(a), "waiting"); SH.sendForApproval(a); });
  when("2027-03-15T12:00", () => SH.approve(a)); assert.deepEqual(fees(a)[1], span("2027-03-15", "2027-04-15"));
});
