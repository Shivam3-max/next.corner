import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { all, get, run } from "./db";
import { laterOf, type Hours } from "./hours";
import { CLOSED, UserError } from "./orders";
import { MAX_FILE, MAX_PICTURES, START_OPTS, fromPrice, priceOf, printName, printUnit, readOpts, readRates, type PrintOpts, type Rates } from "./print";
import { PRINTS } from "./paths.mjs";
import type { Product } from "./types";

/* Files people send to be printed. They can hold anything: an ID card, a payslip, an exam paper.
   So each one is private to the person who sent it and the one shop that prints it, and it is deleted soon after. */
const DAY = 864e5;
export const KEEP = { unused: DAY, delivered: 2 * DAY, most: 14 * DAY };
const MOST_ON_DISK = 3 * 1024 ** 3, PER_PERSON = 30, PER_HOUR = 300;
const NAME = /^[a-f0-9]{32}\.pdf$/;
export type Job = { id: number; customer: string; corner_id: number; store_id: number | null; file: string; name: string; pages: number; opts: string | null; order_id: number | null; created_at: number; gone_at: number | null };

/** Runs the PDF reader on its own thread, and stops it if a strange file takes too long. */
function pdf(data: { file: string; pictures?: Buffer[] }): Promise<{ pages?: number; locked?: boolean; bad?: boolean }> {
  return new Promise((done) => {
    const w = new Worker(join(process.cwd(), "lib", "pdf-worker.mjs"), { workerData: data, resourceLimits: { maxOldGenerationSizeMb: 512 } });
    const end = (r: { pages?: number; locked?: boolean; bad?: boolean }) => { clearTimeout(t); done(r); w.terminate(); };
    const t = setTimeout(() => end({ bad: true }), 15000);
    w.once("message", end); w.once("error", (e) => { console.error("PDF reader", e.message); end({ bad: true }); });
  });
}
const isPdf = (b: Buffer) => b.subarray(0, 1024).includes("%PDF-");

/** Takes one PDF, or up to 20 photos which become one PDF with a page each. Returns the new job. */
export async function savePrintFile(customer: string, cornerId: number, files: File[]): Promise<{ id: number; pages: number; name: string }> {
  const list = files.filter((f) => f?.size);
  if (!list.length) throw new UserError("Choose a file first.");
  if (list.reduce((t, f) => t + f.size, 0) > MAX_FILE) throw new UserError("This is too big. Keep it under 20 MB.");
  if (list.length > MAX_PICTURES) throw new UserError(`Send up to ${MAX_PICTURES} photos at a time.`);
  const made = (sql: string, ...p: (string | number)[]) => get<{ n: number }>("SELECT count(*) n FROM print_jobs WHERE " + sql, ...p)!.n;
  if (made("customer=? AND created_at>?", customer, Date.now() - DAY) >= PER_PERSON) throw new UserError("You have sent a lot of files today. Please try again tomorrow.");
  if (made("created_at>?", Date.now() - 36e5) >= PER_HOUR) throw new UserError("Many files are coming in right now. Please try again in an hour.");
  sweepPrints();
  if (diskUse() > MOST_ON_DISK) throw new UserError("We can't take new files right now. Please try again later.");
  const data = await Promise.all(list.map(async (f) => Buffer.from(await f.arrayBuffer())));
  const file = randomBytes(16).toString("hex") + ".pdf", at = join(PRINTS, file);
  mkdirSync(PRINTS, { recursive: true, mode: 0o700 });
  let r: Awaited<ReturnType<typeof pdf>>;
  if (isPdf(data[0])) {
    if (data.length > 1) throw new UserError("Send one PDF at a time. You can add another print after this one.");
    await writeFile(at, data[0], { mode: 0o600 });
    r = await pdf({ file: at });
  } else {
    const pictures: Buffer[] = [];
    // One at a time, so twenty big photos never fill the server's memory together.
    for (const b of data) {
      try {
        const img = sharp(b, { limitInputPixels: 60_000_000 }).rotate(), f = (await img.metadata()).format;
        if (!f || !["jpeg", "png", "webp"].includes(f)) throw new Error("type");
        pictures.push(await img.resize(2400, 2400, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer());
      } catch { throw new UserError("We can print PDF files and photos. Save a Word or PowerPoint file as PDF first, then send it here."); }
    }
    r = await pdf({ file: at, pictures });
  }
  if (!r.pages) {
    rmSync(at, { force: true });
    throw new UserError(r.locked ? "This PDF needs a password. Save a copy without the password, then send that." : "We couldn't open this PDF. Try saving it again, or send photos of the pages.");
  }
  const name = (list.length > 1 ? `${list.length} photos` : list[0].name || "Your file").replace(/[\u0000-\u001f]/g, "").slice(0, 120);
  const id = Number(run("INSERT INTO print_jobs(customer,corner_id,file,name,pages,created_at) VALUES(?,?,?,?,?,?)", customer, cornerId, file, name, r.pages, Date.now()).lastInsertRowid);
  return { id, pages: r.pages, name };
}

/* ---------- shops that print ---------- */
/** Admin gives the right, the shop sets its prices, and the shop can pause printing when a machine is down. */
export type PrintRow = { prints: number; prints_off: number; print_rates: string | null };
export const ratesOf = (s: { print_rates: string | null } | undefined): Rates | null => { try { const r = readRates(JSON.parse(s?.print_rates ?? "null")); return typeof r === "string" ? null : r; } catch { return null; } };
export const printState = (id: number) => { const s = get<PrintRow>("SELECT prints,prints_off,print_rates FROM stores WHERE id=?", id); return { may: !!s?.prints, off: !!s?.prints_off, rates: ratesOf(s) }; };
export type PrintShop = { id: number; name: string; rates: Rates; closed: boolean; later: string | null };
const SHOPS = () => `SELECT s.id,s.name,s.slug,s.color,s.opens,s.closes,s.off_days,s.print_rates,${CLOSED} paused FROM stores s WHERE s.prints=1 AND s.prints_off=0 AND s.print_rates IS NOT NULL AND s.listed=1 AND EXISTS(SELECT 1 FROM store_fees WHERE store_id=s.id AND voided_at IS NULL)`;
type ShopRow = Hours & { id: number; name: string; slug: string; color: string; print_rates: string; paused: number };
export const printShops = (cornerId: number): PrintShop[] => all<ShopRow>(`${SHOPS()} AND s.corner_id=?`, cornerId).flatMap((s) => { const rates = ratesOf(s); return rates ? [{ id: s.id, name: s.name, rates, closed: !!s.paused, later: laterOf(s) ?? null }] : []; });
/** What the Print card says, or null when nobody in this Corner prints yet. */
export function printFrom(cornerId: number): number | null { const l = printShops(cornerId).filter((s) => !s.closed); return l.length ? Math.min(...l.map((s) => fromPrice(s.rates))) : null; }
export function setPrintRight(storeId: number, on: boolean) { run("UPDATE stores SET prints=?,prints_off=0 WHERE id=?", on ? 1 : 0, storeId); }
export function savePrintRates(storeId: number, v: unknown) {
  if (!printState(storeId).may) throw new UserError("Printing is not switched on for this shop.");
  const r = readRates(v);
  if (typeof r === "string") throw new UserError(r);
  run("UPDATE stores SET print_rates=? WHERE id=?", JSON.stringify(r), storeId);
}
export function pausePrinting(storeId: number, off: boolean) { run("UPDATE stores SET prints_off=? WHERE id=? AND prints=1", off ? 1 : 0, storeId); }

/* ---------- the shopper's side ---------- */
const mine = (id: number, customer: string) => get<Job>("SELECT * FROM print_jobs WHERE id=? AND customer=? AND order_id IS NULL AND gone_at IS NULL AND created_at>?", id, customer, Date.now() - KEEP.unused);
/** A job not ordered yet, to choose or change how it prints. */
export function draft(id: number, customer: string | null) {
  const j = customer && Number.isInteger(id) ? mine(id, customer) : undefined;
  return j ? { id: j.id, name: j.name, pages: j.pages, storeId: j.store_id, opts: optsOf(j) } : null;
}
const optsOf = (j: { opts: string | null }): PrintOpts => { try { return { ...START_OPTS, ...JSON.parse(j.opts ?? "{}") }; } catch { return START_OPTS; } };
/** Saves how to print it and who prints it. Returns the line for the Bag. */
export function setPrint(id: number, customer: string, cornerId: number, storeId: number, v: unknown): Product {
  const j = mine(id, customer);
  if (!j || j.corner_id !== cornerId) throw new UserError("This file is no longer here. Please send it again.");
  const o = readOpts(v, j.pages);
  if (typeof o === "string") throw new UserError(o);
  const s = printShops(cornerId).find((x) => x.id === storeId);
  if (!s || s.closed) throw new UserError("This shop can't print right now. Please choose another.");
  const p = priceOf(s.rates, o, j.pages);
  if (!p.ok) throw new UserError(`${s.name}: ${p.why.toLowerCase()}.`);
  run("UPDATE print_jobs SET store_id=?,opts=? WHERE id=?", storeId, JSON.stringify(o), id);
  return printLines(cornerId, [id], customer)[0];
}
export function dropPrint(id: number, customer: string) { const j = mine(id, customer); if (j) erase(j); }
/** Print jobs as Bag lines. Their IDs are negative, so they never meet a product's. Prices come from the shop's prices as they are now. */
export function printLines(cornerId: number, ids: number[], customer: string | null): (Product & { qty: 1; available: boolean })[] {
  if (!customer || !ids.length) return [];
  const shops = new Map(all<ShopRow>(`${SHOPS()} AND s.corner_id=?`, cornerId).map((s) => [s.id, s]));
  return ids.flatMap((id) => {
    const j = get<Job & { store: string | null }>("SELECT j.*,s.name store FROM print_jobs j LEFT JOIN stores s ON s.id=j.store_id WHERE j.id=? AND j.customer=? AND j.corner_id=? AND j.order_id IS NULL AND j.store_id IS NOT NULL", id, customer, cornerId);
    if (!j) return [];
    const s = shops.get(j.store_id!), rates = ratesOf(s), o = optsOf(j), p = rates && priceOf(rates, o, j.pages), ok = !!p?.ok && !!mine(id, customer), price = p?.ok ? p.total : 0;
    return [{ id: -j.id, store_id: j.store_id!, cat: "print", sub: "Print", name: printName(o), unit: printUnit(o, j.pages), mrp: price, price, art: "print", color: "#2b3ff2", photo: null, in_stock: ok ? 1 : 0, store_name: j.store ?? "", store_slug: s?.slug ?? "", paused: s?.paused ?? 0, master_id: null, opens: s?.opens ?? null, closes: s?.closes ?? null, off_days: s?.off_days ?? null, qty: 1 as const, available: ok && !s!.paused }];
  });
}
/** Ties a job to its order. Called inside the order's own transaction. */
export function orderPrint(jobId: number, orderId: number) { if (!run("UPDATE print_jobs SET order_id=? WHERE id=? AND order_id IS NULL AND gone_at IS NULL", orderId, jobId).changes) throw new UserError("This file is no longer here. Please send it again."); }

/* ---------- the shop's side, and deleting ---------- */
/** 1 when a file must go: never ordered within a day, its order or line was cancelled, or two days after delivery. */
const DONE = () => { const now = Date.now(); return `(CASE WHEN j.created_at<${now - KEEP.most} THEN 1 WHEN j.order_id IS NULL THEN j.created_at<${now - KEEP.unused} ELSE NOT EXISTS(SELECT 1 FROM order_items i JOIN order_stores x ON x.id=i.order_store_id JOIN orders o ON o.id=x.order_id WHERE i.product_id=-j.id AND o.id=j.order_id AND i.ok=1 AND x.status<>'rejected' AND o.status<>'cancelled' AND (o.delivered_at IS NULL OR o.delivered_at>${now - KEEP.delivered})) END)`; };
export type Ticket = { id: number; name: string; pages: string; total: number; note: string; ready: boolean };
/** What a printed line needs on the shop's and the shopper's order. */
export function ticketOf(productId: number, orderId: number): Ticket | null {
  const j = productId < 0 && get<Job & { done: number }>(`SELECT j.*,${DONE()} done FROM print_jobs j WHERE j.id=? AND j.order_id=?`, -productId, orderId);
  if (!j) return null;
  const o = optsOf(j);
  return { id: j.id, name: j.name, pages: o.pages, total: j.pages, note: o.note, ready: !j.gone_at && !j.done };
}
/** The file itself, only for the person who sent it or the shop that prints it. Admin can't open it. */
export async function openPrint(id: number, who: { customer: string | null; storeId: number | null }) {
  const j = get<Job & { code: string | null }>(`SELECT j.*,o.code FROM print_jobs j LEFT JOIN orders o ON o.id=j.order_id WHERE j.id=? AND j.gone_at IS NULL AND NOT ${DONE()}`, id);
  if (!j || !((who.customer && j.customer === who.customer) || (who.storeId && j.order_id && j.store_id === who.storeId)) || !NAME.test(j.file)) return null;
  try { return { data: await readFile(join(PRINTS, j.file)), name: `${j.code ?? "NextCorner"}-print-${j.id}.pdf` }; } catch { return null; }
}
function erase(j: { id: number; file: string }) {
  if (NAME.test(j.file)) rmSync(join(PRINTS, j.file), { force: true });
  // The row stays without the file name or note, so its number is never used again.
  run("UPDATE print_jobs SET gone_at=?,name='',opts=json_set(opts,'$.note','') WHERE id=?", Date.now(), j.id);
}
/** When someone deletes their details, their files go at once. */
export function erasePrintsOf(customer: string) {
  for (const j of all<{ id: number; file: string }>("SELECT id,file FROM print_jobs WHERE customer=? AND gone_at IS NULL", customer)) erase(j);
  run("UPDATE print_jobs SET customer='deleted' WHERE customer=?", customer);
}
const onDisk = () => (existsSync(PRINTS) ? readdirSync(PRINTS).filter((f) => NAME.test(f)) : []);
const diskUse = () => onDisk().reduce((t, f) => { try { return t + statSync(join(PRINTS, f)).size; } catch { return t; } }, 0);
/** Deletes every file whose time is up, and any file left behind without a job. */
export function sweepPrints() {
  for (const j of all<{ id: number; file: string }>(`SELECT j.id,j.file FROM print_jobs j WHERE j.gone_at IS NULL AND ${DONE()}`)) erase(j);
  const known = new Set(all<{ file: string }>("SELECT file FROM print_jobs WHERE gone_at IS NULL").map((j) => j.file));
  for (const f of onDisk()) { const at = join(PRINTS, f); try { if (!known.has(f) && Date.now() - statSync(at).mtimeMs > 36e5) rmSync(at, { force: true }); } catch { /* already gone */ } }
}
