import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
const dir = mkdtempSync(join(tmpdir(), "nc-"));
process.env.DATABASE_FILE = join(dir, "t.db");
const { get, run } = await import("../lib/db.ts");
const O = await import("../lib/orders.ts"), M = await import("../lib/money.ts"), S = await import("../lib/settings.ts"), V = await import("../lib/services.ts");
for (const [slug, name, price] of [["fresh-basket", "Test Rice", 150], ["green-cart", "Test Tomatoes", 60]])
  run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words) SELECT id,cat,'Test',?,'1 kg',200,?,'box',color,'' FROM stores WHERE slug=?", name, price, slug);
const pid = (n) => get("SELECT id FROM products WHERE name=?", n).id, sid = (s) => get("SELECT id FROM stores WHERE slug=?", s).id;
const order = (id) => get("SELECT * FROM orders WHERE id=?", id);
/** A grocery and vegetable order, collected and out for delivery. */
function out(pay = "cash") {
  const bag = { [pid("Test Rice")]: 1, [pid("Test Tomatoes")]: 2 };
  const code = O.placeOrder({ customer: "me", cornerId: 1, bag, expected: O.priceBag(1, bag).total, name: "Test", phone: "9876543210", address: "House 1, Test Street", note: "", pay });
  const o = get("SELECT * FROM orders WHERE code=?", code);
  for (const p of O.partsOf(o.id)) { O.storeStep(p.id, p.store_id, "accepted"); O.storeStep(p.id, p.store_id, "ready"); O.pickUp(p.id, 1); }
  return order(o.id);
}
const G = sid("fresh-basket"), T = sid("green-cart"), due = (id) => M.payoutsDue(id)[0];

test("one cash payment gives each shop its full sales and keeps the delivery charge", () => {
  const o = out(); assert.equal(o.total, 290); assert.equal(due(G), undefined);
  O.deliver(o.id, 1, o.otp, "cash");
  assert.deepEqual([due(G).sales, due(G).orders], [150, 1]);
  assert.equal(due(T).sales, 120);
  assert.equal(M.cashWith(1)[0].held, 290);
});
test("a shop is paid once, for the right amount, and it can be undone", () => {
  assert.throws(() => M.payStore(G, 999, "cash", ""), /amount changed/);
  assert.throws(() => M.payStore(G, 150, "upi", ""), /reference/);
  assert.throws(() => M.payStore(G, 150, "card", "12345"), /how you paid/);
  const id = M.payStore(G, 150, "upi", "412345678901");
  assert.equal(due(G), undefined); assert.throws(() => M.payStore(G, 150, "cash", ""), /Nothing is owed/);
  assert.equal(due(T).sales, 120);
  const o = out(); O.deliver(o.id, 1, o.otp, "cash"); assert.equal(due(G).sales, 150);
  M.voidPayout(id); assert.equal(due(G).sales, 300); assert.throws(() => M.voidPayout(id), /not found/);
});
test("Runner cash goes down only by what was handed in", () => {
  assert.equal(M.cashWith(1)[0].held, 580);
  assert.throws(() => M.takeCash(1, 581), /can't take more/); assert.throws(() => M.takeCash(1, 0), /whole rupees/);
  M.takeCash(1, 500); assert.equal(M.cashWith(1)[0].held, 80);
  M.voidHandover(get("SELECT max(id) id FROM handovers").id); assert.equal(M.cashWith(1)[0].held, 580);
});
test("UPI at the door is not cash, and waits to be checked", () => {
  const o = out("cash"); O.deliver(o.id, 1, o.otp, "upi", "1234");
  assert.equal(M.cashWith(1)[0].held, 580); assert.deepEqual(M.upiToCheck().map((x) => x.id), [o.id]);
});
test("an online payment counts once and the Runner collects nothing", () => {
  const o = out("upi"); run("UPDATE orders SET rzp_order='order_A' WHERE id=?", o.id);
  assert.equal(M.markOnline("order_A", "pay_1", 100), false); assert.equal(order(o.id).paid_at, null);
  assert.equal(M.markOnline("order_A", "pay_1", 29000), true); assert.equal(M.markOnline("order_A", "pay_1", 29000), true);
  assert.equal(order(o.id).refund_due, 0); O.deliver(o.id, 1, o.otp); assert.equal(order(o.id).paid_how, "razorpay");
  assert.equal(M.cashWith(1)[0].held, 580); assert.equal(M.markOnline("nope", "p", 1), false);
});
test("money paid twice or on a cancelled order is marked for refund", () => {
  const a = out("upi"); run("UPDATE orders SET rzp_order='order_B' WHERE id=?", a.id); O.deliver(a.id, 1, a.otp, "cash");
  M.markOnline("order_B", "pay_2", 29000); assert.equal(order(a.id).refund_due, 290); assert.equal(order(a.id).paid_how, "cash");
  const b = out("upi"); run("UPDATE orders SET rzp_order='order_C' WHERE id=?", b.id); M.markOnline("order_C", "pay_3", 29000);
  O.cancelByAdmin(b.id); assert.equal(order(b.id).refund_due, 290); assert.equal(M.refundsDue().length, 2);
  const before = due(G).orders; assert.equal(before, 5);
});
test("shop fees run month to month", () => {
  const ist = (s) => Date.parse(s + "T00:00:00+05:30"), now = Date.parse("2027-01-31T15:00:00+05:30");
  assert.equal(M.feeState(null).state, "never");
  run("DELETE FROM store_fees WHERE store_id=?", T);
  const a = M.recordFee(T, "cash", "", now), f = get("SELECT * FROM store_fees WHERE id=?", a);
  assert.equal(f.amount, 1999); assert.equal(f.starts, ist("2027-01-31")); assert.equal(f.ends, ist("2027-02-28"));
  const b = M.recordFee(T, "online", "UTR12345", now); assert.equal(get("SELECT * FROM store_fees WHERE id=?", b).starts, ist("2027-02-28"));
  assert.throws(() => M.recordFee(G, "online", "UTR12345", now), /already on another/); assert.throws(() => M.recordFee(G, "online", "", now), /reference/);
  assert.throws(() => M.voidFee(a), /newer receipt/); M.voidFee(b); assert.equal(M.paidUntil(T), ist("2027-02-28"));
  assert.equal(M.feeState(ist("2027-02-28"), ist("2027-02-25")).state, "soon"); assert.equal(M.feeState(ist("2027-02-28"), ist("2027-03-01")).state, "over");
  run("UPDATE store_fees SET ends=?,voided_at=NULL WHERE store_id=?", Date.now() + 365 * 864e5, T); // keep the shop open for later tests
  assert.equal(M.addMonths(ist("2026-12-15"), 1), ist("2027-01-15"));
});
test("a new shop opens on its first payment, closes five days after its fee ends and reopens when it pays", async () => {
  const D = await import("../lib/data.ts"), day = 864e5, now = Date.now(), bag = { [pid("Test Rice")]: 1 };
  const closed = () => [D.storesIn(1).find((s) => s.id === G)?.paused, O.priceBag(1, bag).lines[0].available, D.onSale(1).some((p) => p.store_id === G)];
  const ended = (ago) => { run("DELETE FROM store_fees WHERE store_id=?", G); run("INSERT INTO store_fees(store_id,amount,method,ref,starts,ends,created_at) VALUES(?,1999,'cash','',?,?,?)", G, now - ago - 30 * day, now - ago, now - ago - 30 * day); };
  run("DELETE FROM store_fees WHERE store_id=?", G); assert.deepEqual(closed(), [undefined, false, false]); // never paid: shoppers don't see it
  assert.equal(M.feeState(M.paidUntil(G)).state, "never");
  const first = M.recordFee(G, "cash", ""); assert.deepEqual(closed(), [0, true, true]); // first payment opens it
  M.voidFee(first); assert.deepEqual(closed(), [undefined, false, false]); // a cancelled receipt closes it again
  ended(5 * day - 6e4); assert.deepEqual(closed(), [0, true, true]); assert.equal(M.feeState(M.paidUntil(G)).state, "over");
  const old = M.paidUntil(G), early = M.recordFee(G, "cash", ""); assert.equal(get("SELECT starts s FROM store_fees WHERE id=?", early).s, old);
  const o = out(); // an order taken before the shop closes
  ended(5 * day + 6e4); assert.deepEqual(closed(), [1, false, false]); assert.equal(M.feeState(M.paidUntil(G)).state, "closed");
  assert.throws(() => O.placeOrder({ customer: "me", cornerId: 1, bag, expected: 170, name: "Test", phone: "9876543210", address: "House 1, Test Street", note: "", pay: "cash" }), /just closed/);
  const was = due(G).sales; O.deliver(o.id, 1, o.otp, "cash"); assert.equal(due(G).sales, was + 150); // still delivered and still owed
  assert.equal(D.storesIn(1).find((s) => s.id === T).paused, 0);
  const id = M.recordFee(G, "cash", ""); assert.deepEqual(closed(), [0, true, true]); assert.equal(get("SELECT starts s FROM store_fees WHERE id=?", id).s, M.dayStart());
  run("UPDATE stores SET paused=1 WHERE id=?", G); assert.deepEqual(closed(), [1, false, false]); // paying never opens a shop that paused itself
  run("UPDATE stores SET paused=0 WHERE id=?", G);
});
test("the scanner carries the exact amount and order number", () => {
  assert.equal(S.upiLink(S.settings(), 10, "x"), null);
  for (const bad of ["abc", "a@b c", "x@y&am=1", "@bank"]) assert.equal(S.upiOk(bad), false);
  S.saveSettings({ upi: "shop.test@okbank", payee: "Test & Co" });
  assert.equal(S.upiLink(S.settings(), 270, "NC1001"), "upi://pay?pa=shop.test%40okbank&pn=Test%20%26%20Co&am=270.00&cu=INR&tn=NC1001");
});
test("shoppers see only what joined shops have listed", async () => {
  const D = await import("../lib/data.ts"), C = await import("../lib/catalog.ts");
  const id = Number(run("INSERT INTO stores(corner_id,slug,name,cat,tagline,color,paused) VALUES(1,'new-shop','New Shop','grocery','','#000',0)").lastInsertRowid);
  const seen = () => [D.storesIn(1).some((s) => s.id === id), D.search(1, "Zebra Tea").length, D.byCategory(1, "grocery").some((p) => p.store_id === id)];
  M.recordFee(id, "cash", ""); assert.deepEqual(seen(), [false, 0, false]); // paid, nothing listed
  run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words) VALUES(?,'grocery','Tea','Zebra Tea','1 kg',90,80,'box','#000','')", id);
  assert.deepEqual(seen(), [false, 0, false]); // paid and listed, not approved
  run("UPDATE stores SET listed=1 WHERE id=?", id);
  assert.deepEqual(seen(), [true, 1, true]);
  run("DELETE FROM store_fees WHERE store_id=?", id); assert.deepEqual(seen(), [false, 0, false]); // listed, not paid
  // a ready-made product no shop has listed stays hidden
  const m = C.MASTER[0]; run("DELETE FROM products WHERE master_id=?", m.id); assert.equal(D.onSale(1).some((p) => p.master_id === m.id), false);
});
test("a shop fee paid through Razorpay makes one receipt and opens the shop", async () => {
  run("DELETE FROM store_fees WHERE store_id=?", G); M.openFeeOrder("order_fee1", G, 1999);
  const { POST } = await import("../app/api/razorpay/route.ts"), body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_fee1", order_id: "order_fee1", amount: 199900 } } } });
  const send = (secret) => POST(new Request("http://x/api/razorpay", { method: "POST", body, headers: { "x-razorpay-signature": createHmac("sha256", secret).update(body).digest("hex") } }));
  process.env.RAZORPAY_WEBHOOK_SECRET = "right";
  assert.equal((await send("wrong")).status, 401); assert.equal(M.feeState(M.paidUntil(G)).state, "never");
  assert.equal((await send("right")).status, 200); await send("right"); assert.equal(M.markFeePaid("order_fee1", "pay_fee1"), true);
  const l = M.feesOf(G); assert.equal(l.length, 1); assert.deepEqual([l[0].amount, l[0].method, l[0].ref], [1999, "online", "pay_fee1"]); assert.equal(M.feeState(M.paidUntil(G)).state, "ok");
  assert.equal(M.markFeePaid("order_unknown", "p"), false); delete process.env.RAZORPAY_WEBHOOK_SECRET;
  process.env.RAZORPAY_KEY_ID = "rzp_test_x"; process.env.RAZORPAY_KEY_SECRET = "x";
  assert.deepEqual([V.razorpayOn(), V.payOrdersOnline(), V.razorpayLive()], [true, false, false]); delete process.env.RAZORPAY_KEY_ID; delete process.env.RAZORPAY_KEY_SECRET;
});
test("Razorpay messages need the right signature", () => {
  const sig = createHmac("sha256", "s").update("body").digest("hex");
  assert.equal(V.webhookOk("body", sig, "s"), true); assert.equal(V.webhookOk("body2", sig, "s"), false); assert.equal(V.webhookOk("body", "", "s"), false); assert.equal(V.razorpayOn(), false);
});
test("a live server starts with the admin login and no made-up shops, and backups open", () => {
  const env = { ...process.env, DATABASE_FILE: join(dir, "live.db"), NODE_ENV: "production", DEMO_ADMIN_PASSCODE: "only-for-this-test", BACKUP_DIR: join(dir, "b") }, root = new URL("..", import.meta.url).pathname;
  const js = `import "./tests/hooks.mjs"; const {get}=await import("./lib/db.ts"); console.log(JSON.stringify(get("SELECT (SELECT count(*) FROM staff) f,(SELECT count(*) FROM stores) s,(SELECT count(*) FROM corners) c")))`;
  const opt = { cwd: decodeURIComponent(root), env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] };
  for (let i = 0; i < 2; i++) assert.deepEqual(JSON.parse(execFileSync("node", ["--input-type=module", "-e", js], opt)), { f: 1, s: 0, c: 0 });
  assert.match(execFileSync("node", ["scripts/backup.mjs"], opt), /Backed up/);
});

test("a shop's payout details are checked, shortened and flagged when they change", () => {
  const set = (f) => M.setPayTo(G, { name: "Fresh Basket", ...f });
  for (const bad of [{ way: "upi", upi: "nobank" }, { way: "bank", account: "123", ifsc: "HDFC0001234" }, { way: "bank", account: "123456789012", ifsc: "HDFC1001234" }, { way: "upi", upi: "a@bank", name: "" }]) assert.throws(() => set(bad), O.UserError);
  assert.equal(M.payTo(G), undefined); set({ way: "upi", upi: "fresh@bank" });
  assert.equal(M.justChanged(M.payTo(G)), false); assert.match(M.payToShort(M.payTo(G)), /fresh@bank/);
  set({ way: "bank", account: "1234 5678 9012", ifsc: "hdfc0001234" }); const p = M.payTo(G);
  assert.deepEqual([p.upi, p.account, p.ifsc, M.justChanged(p)], [null, "123456789012", "HDFC0001234", true]);
  assert.doesNotMatch(M.payToShort(p), /12345678/); assert.equal(M.payTo(T), undefined);
});
test("a payout lists exactly the orders inside it", () => {
  const o = out(); O.deliver(o.id, 1, o.otp, "cash"); assert.ok(M.ordersIn(G, null).some((x) => x.code === o.code));
  const d = due(G), waiting = M.ordersIn(G, null), id = M.payStore(G, d.sales, "upi", "REF12345"), paid = M.ordersIn(G, id);
  assert.deepEqual(paid, waiting); assert.equal(paid.reduce((n, x) => n + x.amount, 0), d.sales); assert.equal(M.ordersIn(G, null).length, 0);
});
