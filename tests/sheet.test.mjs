import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "nc-sheet-"));
process.env.DATABASE_FILE = join(dir, "t.db"); process.env.PHOTO_DIR = join(dir, "photos");
const { get } = await import("../lib/db.ts");
const X = await import("../lib/sheet.ts");
const P = await import("../lib/photos.ts");
const { default: write } = await import("write-excel-file/node");
const { default: sharp } = await import("sharp");
const xl = async (rows, name = "a.xlsx") => new File([await write(rows.map((r) => r.map((v) => (v == null ? null : { value: v, type: typeof v === "number" ? Number : String })))).toBuffer()], name);
const H = ["Product name", "Size", "Group", "MRP", "Your price", "In stock", "Search words"];
const dairy = get("SELECT id FROM stores WHERE slug='morning-dairy'").id;
const count = () => get("SELECT count(*) n FROM products WHERE store_id=?", dairy).n;

test("the downloaded sheet uploads back with no changes", async () => {
  const r = await X.importSheet(dairy, new File([await X.makeSheet(dairy)], "x.xlsx"), true);
  assert.deepEqual([r.add.length, r.update.length, r.problems.length, r.same], [0, 0, 0, count()]);
});
test("preview saves nothing, saving adds and updates", async () => {
  const milk = get("SELECT * FROM products WHERE store_id=? AND name='Amul Taaza Toned Milk'", dairy), before = count();
  const rows = [H, ["amul  taaza toned milk", milk.unit, null, milk.mrp, milk.price - 1, null, null], ["Goat Milk", "500 ml", "Milk", "₹1,080", "Rs. 70", "No", "bakri"]];
  const a = await X.importSheet(dairy, await xl(rows), false);
  assert.deepEqual([a.add.length, a.update.length, count()], [1, 1, before]);
  await X.importSheet(dairy, await xl(rows), true);
  const now = get("SELECT * FROM products WHERE id=?", milk.id), goat = get("SELECT * FROM products WHERE name='Goat Milk'");
  assert.equal(now.price, milk.price - 1); assert.equal(now.sub, milk.sub); assert.equal(now.words, milk.words); assert.equal(now.in_stock, milk.in_stock);
  assert.deepEqual([goat.mrp, goat.price, goat.in_stock, goat.store_id, goat.cat], [1080, 70, 0, dairy, "dairy"]);
});
test("bad rows are named by row number and skipped", async () => {
  const r = await X.importSheet(dairy, await xl([["My shop list"], H, ["Good", "1 kg", "A", 10, 9], ["Too dear", "1 kg", "A", 10, 12], [null, "1 kg", "A", 10, 9], ["Paise", "1 kg", "A", 10.5, 9], ["Good", "1kg", "A", 10, 9], ["Free", "1 kg", "A", 10, 0], ["Hmm", "1 kg", "A", 10, 9, "maybe"]]), false);
  assert.equal(r.add.length, 1); assert.deepEqual(r.problems.map((p) => p.line), [4, 5, 6, 7, 8, 9]);
});
test("CSV works, other files are refused in plain words", async () => {
  const r = await X.importSheet(dairy, new File(['\uFEFFProduct,Size,MRP,Price\r\n"Cheese, sliced",200 g,"1,150",140\r\n'], "a.csv"), false);
  assert.deepEqual([r.add[0].name, r.add[0].mrp, r.add[0].price], ["Cheese, sliced", 1150, 140]);
  const no = (f, re) => assert.rejects(X.importSheet(dairy, f, false), re);
  await no(new File(["hello"], "a.xls"), /\.xlsx/); await no(new File(["PK broken"], "a.xlsx"), /couldn't read/);
  await no(new File([""], "a.xlsx"), /Choose/); await no(await xl([["a", "b"], ["c", "d"]]), /column names/);
  await no(new File([new Uint8Array(3 * 1024 * 1024 + 1)], "a.xlsx"), /too big/);
});
test("a file that unpacks to gigabytes is refused", async () => {
  const b = Buffer.from(await (await xl([H, ["A1", "1", "", 2, 1]])).arrayBuffer()), at = b.indexOf("PK\x01\x02", 0, "latin1");
  b.writeUInt32LE(4_000_000_000, at + 24);
  await assert.rejects(X.importSheet(dairy, new File([b], "a.xlsx"), false), /too big to read/);
});
test("photos are redrawn, stripped of location and safely named", async () => {
  const jpg = await sharp({ create: { width: 900, height: 400, channels: 3, background: "#c33" } }).withExif({ IFD0: { Copyright: "secret" } }).jpeg().toBuffer();
  const name = await P.savePhoto(new File([jpg], "../../x.jpg"), "product"), out = await P.readPhoto(name), m = await sharp(out).metadata();
  assert.match(name, /^[a-f0-9]{24}\.webp$/); assert.deepEqual([m.format, m.width, m.height, m.exif], ["webp", 700, 700, undefined]);
  assert.equal(await P.readPhoto("../t.db"), null);
  await assert.rejects(P.savePhoto(new File(["<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'/>"], "a.png"), "shop"), /couldn't open/);
  await P.dropPhoto(name); assert.equal(existsSync(join(dir, "photos", name)), false);
});
