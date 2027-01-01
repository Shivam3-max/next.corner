import { readSheet } from "read-excel-file/node";
import writeExcelFile from "write-excel-file/node";
import { all, run, tx } from "./db";
import { readyPic } from "./ready";
import { UserError } from "./orders";

export type SheetRow = { line: number; name: string; unit: string; sub: string | null; mrp: number; price: number; in_stock: number | null; words: string | null };
export type Problem = { line: number; text: string };
export type Preview = { add: SheetRow[]; update: (SheetRow & { was: string })[]; same: number; problems: Problem[] };

const MAX_ROWS = 1000, MAX_BYTES = 3 * 1024 * 1024, MAX_UNZIPPED = 40 * 1024 * 1024;
const COLS: [keyof SheetRow, string[]][] = [
  ["name", ["product name", "product", "name", "item", "item name"]], ["unit", ["size", "unit", "pack", "pack size", "weight", "quantity"]],
  ["sub", ["group", "category", "type"]], ["mrp", ["mrp", "mrp rs"]], ["price", ["your price", "selling price", "price", "rate", "sale price"]],
  ["in_stock", ["in stock", "stock", "available"]], ["words", ["search words", "other names", "keywords"]],
];
const text = (v: unknown) => (v == null ? "" : String(v)).replace(/\s+/g, " ").trim();
const head = (v: unknown) => text(v).toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
export const sameName = (name: string, unit: string) => (name + "|" + unit).toLowerCase().replace(/\s+/g, "");

/** Adds up the unzipped sizes listed in the file, so a tiny file can't unpack into gigabytes. */
function unzippedSize(b: Buffer) {
  let total = 0;
  for (let i = b.indexOf("PK\x01\x02", 0, "latin1"); i >= 0 && i + 46 <= b.length; i = b.indexOf("PK\x01\x02", i + 46, "latin1")) total += b.readUInt32LE(i + 24);
  return total;
}
export function csvRows(s: string): string[][] {
  const rows: string[][] = [[""]]; let q = false;
  s = s.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i], r = rows[rows.length - 1];
    if (q) { if (c === '"' && s[i + 1] === '"') { r[r.length - 1] += '"'; i++; } else if (c === '"') q = false; else r[r.length - 1] += c; }
    else if (c === '"') q = true;
    else if (c === ",") r.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") r[r.length - 1] += c;
  }
  return rows;
}
async function rowsOf(file: File): Promise<unknown[][]> {
  if (!file.size) throw new UserError("Choose a file first.");
  if (file.size > MAX_BYTES) throw new UserError("This file is too big. Keep it under 3 MB, without pictures.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 2).toString("latin1") === "PK") {
    if (unzippedSize(buf) > MAX_UNZIPPED) throw new UserError("This file is too big to read.");
    try { return (await readSheet(buf)) as unknown[][]; } catch { throw new UserError("We couldn't read this Excel file. Save it again as .xlsx and retry."); }
  }
  if (/\.csv$/i.test(file.name)) return csvRows(buf.toString("utf8"));
  throw new UserError("Please choose an Excel (.xlsx) or CSV file. Older .xls files need to be saved as .xlsx.");
}
function money(v: unknown) {
  const n = typeof v === "number" ? v : Number(text(v).replace(/^(₹|rs\.?|inr)\s*/i, "").replace(/,/g, "").replace(/\/-$/, "") || NaN);
  return Number.isInteger(n) && n > 0 && n <= 100000 ? n : null;
}

export function parseRows(rows: unknown[][]): { rows: SheetRow[]; problems: Problem[] } {
  const at = rows.slice(0, 10).findIndex((r) => r.map(head).some((h) => COLS[0][1].includes(h)) && r.map(head).some((h) => COLS[4][1].includes(h)));
  if (at < 0) throw new UserError("We couldn't find the column names. Keep the first row from our sheet: Product name, Size, Group, MRP, Your price.");
  const heads = rows[at].map(head), col = Object.fromEntries(COLS.map(([k, names]) => [k, names.map((n) => heads.indexOf(n)).find((i) => i >= 0) ?? -1])) as Record<keyof SheetRow, number>;
  for (const [k, label] of [["unit", "Size"], ["mrp", "MRP"]] as const) if (col[k] < 0) throw new UserError(`The ${label} column is missing.`);
  const out: SheetRow[] = [], problems: Problem[] = [], seen = new Map<string, number>();
  const body = rows.slice(at + 1);
  if (body.filter((r) => r.some((c) => text(c))).length > MAX_ROWS) throw new UserError(`Please import up to ${MAX_ROWS} products at a time.`);
  body.forEach((r, i) => {
    const line = at + i + 2, v = (k: keyof SheetRow) => (col[k] < 0 ? "" : r[col[k]]);
    if (!r.some((c) => text(c))) return;
    const bad = (t: string) => { problems.push({ line, text: t }); };
    const name = text(v("name")), unit = text(v("unit")), mrp = money(v("mrp")), price = money(v("price")), st = text(v("in_stock")).toLowerCase();
    if (name.length < 2 || name.length > 60) return bad(name ? `"${name.slice(0, 30)}…" is too long. Use up to 60 letters.` : "Product name is missing.");
    if (!unit || unit.length > 30) return bad(`${name}: size is missing or too long.`);
    if (mrp == null) return bad(`${name}: MRP must be in whole rupees.`);
    if (price == null) return bad(`${name}: price must be in whole rupees.`);
    if (price > mrp) return bad(`${name}: price ₹${price} is above the MRP of ₹${mrp}.`);
    if (st && !/^(yes|y|true|1|no|n|false|0)$/.test(st)) return bad(`${name}: write Yes or No under In stock.`);
    const key = sameName(name, unit);
    if (seen.has(key)) return bad(`${name}, ${unit} is already on row ${seen.get(key)}.`);
    seen.set(key, line);
    out.push({ line, name, unit, sub: text(v("sub")).slice(0, 30) || null, mrp, price, in_stock: !st ? null : /^(no|n|false|0)$/.test(st) ? 0 : 1, words: text(v("words")).toLowerCase().slice(0, 100) || null });
  });
  if (!out.length && !problems.length) throw new UserError("The sheet has no products yet.");
  return { rows: out, problems };
}

type Row = { id: number; name: string; unit: string; sub: string; mrp: number; price: number; in_stock: number; words: string };
const current = (storeId: number) => all<Row>("SELECT id,name,unit,sub,mrp,price,in_stock,words FROM products WHERE store_id=? ORDER BY id", storeId);

export async function importSheet(storeId: number, file: File, save: boolean): Promise<Preview> {
  const { rows, problems } = parseRows(await rowsOf(file));
  return tx(() => {
    const have = new Map(current(storeId).map((p) => [sameName(p.name, p.unit), p]));
    const store = all<{ cat: string; color: string }>("SELECT cat,color FROM stores WHERE id=?", storeId)[0];
    const res: Preview = { add: [], update: [], same: 0, problems };
    for (const r of rows) {
      const p = have.get(sameName(r.name, r.unit));
      if (!p) {
        res.add.push(r);
        if (save) run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words,in_stock) VALUES(?,?,?,?,?,?,?,?,?,?,?)", storeId, store.cat, r.sub ?? "More", r.name, r.unit, r.mrp, r.price, readyPic(r.name), store.color, r.words ?? "", r.in_stock ?? 1);
        continue;
      }
      // An empty cell keeps what the shop already has.
      const sub = r.sub ?? p.sub, words = r.words ?? p.words, in_stock = r.in_stock ?? p.in_stock;
      const was = [p.price !== r.price && `price ₹${p.price}`, p.mrp !== r.mrp && `MRP ₹${p.mrp}`, p.in_stock !== in_stock && (p.in_stock ? "in stock" : "sold out"), p.sub !== sub && `group ${p.sub}`, p.words !== words && "other search words"].filter(Boolean).join(", ");
      if (!was) { res.same++; continue; }
      res.update.push({ ...r, was });
      if (save) run("UPDATE products SET sub=?,mrp=?,price=?,in_stock=?,words=? WHERE id=?", sub, r.mrp, r.price, in_stock, words, p.id);
    }
    return res;
  });
}

const HEAD = ["Product name", "Size", "Group", "MRP", "Your price", "In stock", "Search words"];
const EXAMPLE = [["Whole Wheat Flour", "5 kg", "Flour & Rice", 285, 262, "Yes", "atta"], ["Instant Coffee", "100 g", "Tea & Coffee", 330, 305, "Yes", "coffee powder"], ["Salted Butter", "100 g", "Dairy", 60, 58, "No", "makhan"]];
const HELP = ["Fill the Products sheet, one product per row.", "MRP and Your price: whole rupees only. Your price can't be above the MRP.", "Group is the shelf name shoppers see, like Snacks or Tea & Coffee.", "In stock: write Yes or No. Leave it empty on a new product and it counts as Yes.", "Search words: other names people may type. You can leave this empty.", "Upload this sheet again any time. A product with the same name and size is updated, not repeated.", "Removing a row does not delete the product. Write No under In stock to hide it."];

export async function makeSheet(storeId: number): Promise<Buffer> {
  const cell = (v: string | number) => (typeof v === "number" ? { value: v, type: Number } : { value: v, type: String });
  const top = HEAD.map((value) => ({ value, type: String, fontWeight: "bold" as const, backgroundColor: "#EBEDFF" }));
  const widths = [30, 14, 20, 10, 12, 10, 28].map((width) => ({ width }));
  const items = current(storeId).map((p) => [p.name, p.unit, p.sub, p.mrp, p.price, p.in_stock ? "Yes" : "No", p.words].map(cell));
  return writeExcelFile([
    { sheet: "Products", data: [top, ...items], columns: widths, stickyRowsCount: 1 },
    { sheet: "Example", data: [top, ...EXAMPLE.map((r) => r.map(cell))], columns: widths },
    { sheet: "How to fill", data: HELP.map((h) => [cell(h)]), columns: [{ width: 100 }] },
  ]).toBuffer();
}
