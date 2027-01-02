import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { PDFDocument } from "@cantoo/pdf-lib";
const dir = mkdtempSync(join(tmpdir(), "nc-"));
process.env.DATABASE_FILE = join(dir, "t.db"); process.env.PRINT_DIR = join(dir, "prints"); process.env.BACKUP_DIR = join(dir, "backups"); process.env.PHOTO_DIR = join(dir, "photos");
const { all, get, run } = await import("../lib/db.ts"), R = await import("../lib/print.ts"), P = await import("../lib/prints.ts"), O = await import("../lib/orders.ts"), A = await import("../lib/account.ts"), V = await import("../lib/offers.ts"), X = await import("../lib/demo.ts"), B = await import("../lib/backup.mjs");
const DAY = 864e5, shop = get("SELECT id FROM stores WHERE slug='paper-and-pen'").id, other = get("SELECT id FROM stores WHERE slug='fixwell'").id;
const rates = { page: { A4: { bw: 3, colour: 10 }, A3: { bw: 10, colour: null }, A5: { bw: null, colour: null }, Legal: { bw: null, colour: null } }, paper: { thick: 2, glossy: 15, card: null }, finish: { staple: 0, spiral: 40, laminate: 20 }, both: true };
const pdf = async (n, how) => { const d = await PDFDocument.create(); for (let i = 0; i < n; i++) d.addPage().drawText("Page " + (i + 1)); if (how) d.encrypt(how); return new File([await d.save()], "my resume.pdf", { type: "application/pdf" }); };
const o = (x = {}) => ({ ...R.START_OPTS, ...x }), files = () => (existsSync(process.env.PRINT_DIR) ? readdirSync(process.env.PRINT_DIR).length : 0);
const order = (me, bag) => { const q = O.priceBag(1, bag, me); return get("SELECT * FROM orders WHERE code=?", O.placeOrder({ customer: me, cornerId: 1, bag, expected: q.total, name: "Test Shopper", phone: "9876543210", address: "House 1, Test Street", note: "", pay: "cash" })); };
const ready = async (me, pages = 40, x = {}) => { const j = await P.savePrintFile(me, 1, [await pdf(pages)]); P.setPrint(j.id, me, 1, shop, o(x)); return j.id; };

test("prices add up", () => {
  const t = (x, n = 10) => { const p = R.priceOf(rates, o(x), n); return p.ok ? p.total : p.why; };
  assert.equal(t({}), 30); assert.equal(t({ ink: "colour", copies: 2 }), 200);
  assert.equal(t({ both: true, paper: "thick" }, 5), 15 + 2 * 3); // 5 pages on 3 sheets
  assert.equal(t({ finish: "spiral", copies: 3 }), 90 + 120); assert.equal(t({ finish: "laminate", both: true }, 4), 12 + 40); assert.equal(t({ finish: "staple" }), 30);
  assert.equal(t({ pages: "1-3,5,2" }), 12);
  assert.match(t({ paper: "card" }), /No card sheet/); assert.match(t({ size: "A3", ink: "colour" }), /No colour A3/); assert.match(t({ paper: "glossy", both: true }), /one side/);
});
test("page numbers and choices are checked", () => {
  for (const bad of ["0", "4-2", "11", "a", "1,,2", "1-", "-3", "99999999"]) assert.equal(R.countPages(bad, 10), null, bad);
  assert.equal(R.countPages(" 2 - 4 , 9 ", 10), 4);
  for (const bad of [{ copies: 0 }, { copies: 101 }, { copies: 1.5 }, { size: "toString" }, { paper: "gold" }, { pages: "12" }]) assert.equal(typeof R.readOpts(o(bad), 10), "string", JSON.stringify(bad));
  assert.match(R.readOpts(o({ copies: 51 }), 10), /up to 500/); assert.equal(typeof R.readOpts(null, 3), "string");
  assert.equal(R.readOpts(o({ both: true }), 1).both, false);
  assert.match(R.readRates({}), /at least one/); assert.match(R.readRates({ page: { A4: { bw: 0 } } }), /1 or more/); assert.equal(typeof R.readRates({ page: { A4: { bw: 1.5 } } }), "string");
});
test("only a shop Admin allowed can print, and only after it sets prices", () => {
  assert.equal(P.printFrom(1), null); assert.deepEqual(V.servicesIn(1), []);
  assert.throws(() => P.savePrintRates(shop, rates), /not switched on/);
  P.setPrintRight(shop, true); assert.equal(P.printShops(1).length, 0);
  P.savePrintRates(shop, rates); assert.equal(P.printFrom(1), 3);
  P.pausePrinting(shop, true); assert.equal(P.printShops(1).length, 0); P.pausePrinting(shop, false);
  for (const w of ["print", "Xerox", "photo copy", "a4", "colour printouts", "lamination"]) assert.equal(V.servicesIn(1, w).length, 1, w);
  for (const w of ["milk", "a", "sprint"]) assert.equal(V.servicesIn(1, w).length, 0, w);
});
test("files are read safely", async () => {
  const n = files();
  assert.equal((await P.savePrintFile("f", 1, [await pdf(7)])).pages, 7);
  const pic = async (w, h) => new File([await sharp({ create: { width: w, height: h, channels: 3, background: "#4466ff" } }).png().toBuffer()], "x.png");
  const two = await P.savePrintFile("f", 1, [await pic(800, 1200), await pic(1200, 800)]); assert.deepEqual([two.pages, two.name], [2, "2 photos"]);
  const made = await PDFDocument.load((await P.openPrint(two.id, { customer: "f", storeId: null })).data), [a, b] = made.getPages().map((p) => p.getSize());
  assert.ok(a.height > a.width && b.width > b.height);
  await assert.rejects(P.savePrintFile("f", 1, [new File(["PK hello"], "essay.docx")]), /as PDF first/);
  await assert.rejects(P.savePrintFile("f", 1, [new File(["%PDF-1.7 rubbish"], "bad.pdf")]), /couldn't open/);
  await assert.rejects(P.savePrintFile("f", 1, [await pdf(2, { userPassword: "secret", ownerPassword: "x" })]), /password/);
  assert.equal((await P.savePrintFile("f", 1, [await pdf(2, { ownerPassword: "x" })])).pages, 2); // opens freely, only editing is locked
  await assert.rejects(P.savePrintFile("f", 1, []), /Choose a file/); await assert.rejects(P.savePrintFile("f", 1, [await pdf(1), await pdf(1)]), /one PDF/);
  assert.equal(files(), n + 3);
});
test("a print goes from Bag to door, and only the right people open it", async () => {
  const id = await ready("me", 40, { pages: "1-35", note: "Call if unclear" }), tomato = get("SELECT p.id FROM products p JOIN stores s ON s.id=p.store_id WHERE s.slug='green-cart' LIMIT 1").id;
  const q = O.priceBag(1, { [-id]: 9, [tomato]: 1 }, "me"), l = q.lines.find((x) => x.id === -id);
  assert.deepEqual([l.qty, l.price, l.name, l.unit], [1, 105, "Printing, A4 black and white", "35 pages, 1 copy"]);
  assert.equal(O.priceBag(1, { [-id]: 1 }, "thief").lines.length, 0); assert.equal(O.priceBag(1, { [-id]: 1 }).lines.length, 0);
  const may = async (customer, storeId) => !!(await P.openPrint(id, { customer, storeId }));
  assert.equal(await may("me", null), true); assert.equal(await may(null, shop), false); // the shop waits for an order
  const ord = order("me", { [-id]: 1, [tomato]: 1 }), parts = O.partsOf(ord.id), part = parts.find((p) => p.store_id === shop), t = part.items[0].print;
  assert.deepEqual([t.pages, t.total, t.note, t.ready], ["1-35", 40, "Call if unclear", true]);
  assert.equal(await may(null, shop), true); assert.equal(await may(null, other), false); assert.equal(await may("thief", null), false); assert.equal(await may(null, null), false);
  assert.equal(O.priceBag(1, { [-id]: 1 }, "me").lines.length, 0); assert.throws(() => P.setPrint(id, "me", 1, shop, o()), /no longer here/);
  for (const p of parts) { O.storeStep(p.id, p.store_id, "accepted"); O.storeStep(p.id, p.store_id, "ready"); O.pickUp(p.id, 1); }
  O.deliver(ord.id, 1, ord.otp, "cash"); P.sweepPrints(); assert.equal(await may(null, shop), true); // kept two days for a reprint
  run("UPDATE orders SET delivered_at=? WHERE id=?", Date.now() - 2 * DAY - 1000, ord.id); assert.equal(await may(null, shop), false);
  const n = files(); P.sweepPrints(); assert.equal(files(), n - 1);
  const gone = O.partsOf(ord.id).find((p) => p.store_id === shop).items[0].print; assert.deepEqual([gone.ready, gone.name, gone.note], [false, "", ""]);
});
test("a cancelled, rejected or refused print deletes its file", async () => {
  const end = async (f) => { const id = await ready("c"), ord = order("c", { [-id]: 1 }); f(ord, O.partsOf(ord.id)[0]); assert.equal(await P.openPrint(id, { customer: "c", storeId: shop }), null); const n = files(); P.sweepPrints(); assert.equal(files(), n - 1); assert.equal(get("SELECT status s FROM orders WHERE id=?", ord.id).s, "cancelled"); };
  await end((x) => O.cancelByCustomer(x.code, "c")); await end((_, p) => O.storeStep(p.id, shop, "rejected")); await end((_, p) => O.itemUnavailable(p.items[0].id, shop)); await end((x) => O.cancelByAdmin(x.id));
});
test("prices follow the shop, and an expired file can't be ordered", async () => {
  const id = await ready("p"), q = O.priceBag(1, { [-id]: 1 }, "p"); assert.equal(q.subtotal, 120);
  P.savePrintRates(shop, { ...rates, page: { ...rates.page, A4: { bw: 4, colour: 10 } } });
  assert.throws(() => O.placeOrder({ customer: "p", cornerId: 1, bag: { [-id]: 1 }, expected: q.total, name: "Test", phone: "9876543210", address: "House 1, Test Street", note: "", pay: "cash" }), /price changed/);
  P.savePrintRates(shop, rates); P.pausePrinting(shop, true); assert.equal(O.priceBag(1, { [-id]: 1 }, "p").lines[0].available, false); P.pausePrinting(shop, false);
  run("UPDATE print_jobs SET created_at=? WHERE id=?", Date.now() - DAY - 1000, id);
  assert.equal(O.priceBag(1, { [-id]: 1 }, "p").lines[0].available, false); assert.equal(P.draft(id, "p"), null); assert.throws(() => order("p", { [-id]: 1 }), /can't be done/);
  P.sweepPrints(); assert.ok(get("SELECT gone_at g FROM print_jobs WHERE id=?", id).g);
});
test("signing in keeps the file, deleting your details removes it, and backups leave it out", async () => {
  const id = await ready("phone1"); A.joinAccount("d0", "acc", "9000000001", false); assert.equal(A.joinAccount("d1", "phone1", "9000000001", false), "acc"); assert.ok(P.draft(id, "acc"));
  const n = files(), at = B.backup(); assert.deepEqual(readdirSync(at).filter((f) => f.includes("print")), []);
  A.forget("acc"); assert.equal(files(), n - 1); assert.equal(get("SELECT count(*) n FROM print_jobs WHERE customer='acc'").n, 0);
  const stray = join(process.env.PRINT_DIR, "a".repeat(32) + ".pdf"); writeFileSync(stray, "x"); P.sweepPrints(); assert.ok(existsSync(stray)); utimesSync(stray, 1, 1); P.sweepPrints(); assert.ok(!existsSync(stray));
});
test("one person can't flood the server, and the demo prints", async () => {
  for (let i = 0; i < 30; i++) run("INSERT INTO print_jobs(customer,corner_id,file,name,pages,created_at) VALUES('bot',1,'x','x',1,?)", Date.now());
  await assert.rejects(P.savePrintFile("bot", 1, [await pdf(1)]), /a lot of files/);
  X.firstDemo(); const c = get("SELECT id FROM corners WHERE demo=1").id; assert.equal(P.printShops(c).length, 1);
  P.setPrintRight(P.printShops(c)[0].id, false); X.firstDemo(); assert.equal(P.printShops(c).length, 0);
});
