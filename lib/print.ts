/* Printing: what a shopper can choose and what it costs. No database here, so the phone and the server always agree on the price. */
export const SIZES = {
  A4: ["A4", "The normal page size"],
  A3: ["A3", "Twice as big as A4. Charts and drawings"],
  A5: ["A5", "Half of A4. Notes and leaflets"],
  Legal: ["Legal", "Longer than A4. Agreements and affidavits"],
} as const;
export const INKS = { bw: ["Black and white", "For notes, forms and homework"], colour: ["Colour", "For photos, charts and projects"] } as const;
export const PAPERS = {
  plain: ["Plain paper", "Everyday paper, about 75 GSM"],
  thick: ["Thick paper", "Feels better in the hand, about 100 GSM. Resumes and letters"],
  glossy: ["Photo paper", "Shiny paper for photos. Prints on one side"],
  card: ["Card sheet", "Stiff paper. Covers, certificates and invites"],
} as const;
export const FINISHES = {
  none: ["Loose pages", "Just the pages, in order"],
  staple: ["Stapled", "One pin in the corner"],
  spiral: ["Spiral binding", "A book with a plastic coil and covers"],
  laminate: ["Laminated", "Every sheet sealed in clear plastic"],
} as const;
export type Size = keyof typeof SIZES; export type Ink = keyof typeof INKS; export type Paper = keyof typeof PAPERS; export type Finish = keyof typeof FINISHES;
export type PrintOpts = { size: Size; ink: Ink; both: boolean; copies: number; pages: string; paper: Paper; finish: Finish; note: string };
/** null means the shop doesn't offer it. Zero means it is free, which is allowed for everything except the page itself. */
export type Rates = { page: Record<Size, Record<Ink, number | null>>; paper: Record<Exclude<Paper, "plain">, number | null>; finish: Record<Exclude<Finish, "none">, number | null>; both: boolean };

export const MAX_COPIES = 100;
/** Printed pages in one job. Prints can't be resold, so one unpaid job must never cost a shop too much. */
export const MAX_SIDES = 500;
export const MAX_PICTURES = 20;
export const MAX_FILE = 20 * 1024 * 1024;
/** What a shop sees the first time. It changes them to its own prices before saving. */
export const START_RATES: Rates = {
  page: { A4: { bw: 3, colour: 10 }, A3: { bw: null, colour: null }, A5: { bw: null, colour: null }, Legal: { bw: null, colour: null } },
  paper: { thick: null, glossy: null, card: null }, finish: { staple: 0, spiral: null, laminate: null }, both: true,
};
export const START_OPTS: PrintOpts = { size: "A4", ink: "bw", both: false, copies: 1, pages: "", paper: "plain", finish: "none", note: "" };

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
export const SIZE_KEYS = keys(SIZES), INK_KEYS = keys(INKS), PAPER_KEYS = keys(PAPERS), FINISH_KEYS = keys(FINISHES);
const has = (o: object, k: unknown) => typeof k === "string" && Object.hasOwn(o, k);

/** Rebuilds the prices from whatever was sent. Returns a sentence when something is wrong. */
export function readRates(v: unknown): Rates | string {
  const f = (v ?? {}) as Partial<Rates>, out: Rates = structuredClone(START_RATES);
  let bad = "", any = false;
  const num = (x: unknown, min: number, what: string) => { if (x === null || x === undefined) return null; const n = Number(x); if (!Number.isInteger(n) || n < min || n > 1000) { bad ||= `${what}: use whole rupees${min ? ", 1 or more" : ""}.`; return null; } return n; };
  for (const s of SIZE_KEYS) for (const i of INK_KEYS) { const n = num(f.page?.[s]?.[i], 1, `${s} ${INKS[i][0].toLowerCase()}`); out.page[s][i] = n; any ||= n !== null; }
  for (const p of PAPER_KEYS) if (p !== "plain") out.paper[p] = num(f.paper?.[p], 0, PAPERS[p][0]);
  for (const x of FINISH_KEYS) if (x !== "none") out.finish[x] = num(f.finish?.[x], 0, FINISHES[x][0]);
  out.both = f.both === true;
  return bad || (any ? out : "Add a price for at least one page size.");
}
/** Rebuilds the choices from whatever was sent. Returns a sentence when something is wrong. */
export function readOpts(v: unknown, total: number): PrintOpts | string {
  const f = (v ?? {}) as Partial<PrintOpts>, copies = Number(f.copies);
  if (!has(SIZES, f.size) || !has(INKS, f.ink) || !has(PAPERS, f.paper) || !has(FINISHES, f.finish)) return "Please choose how to print it.";
  if (!Number.isInteger(copies) || copies < 1 || copies > MAX_COPIES) return `Choose between 1 and ${MAX_COPIES} copies.`;
  const pages = typeof f.pages === "string" ? f.pages.replace(/\s+/g, "").slice(0, 200) : "", n = countPages(pages, total);
  if (n === null) return `Write pages like 1-3, 5. This file has ${total} page${total === 1 ? "" : "s"}.`;
  if (n * copies > MAX_SIDES) return `One print job can have up to ${MAX_SIDES} pages. Please split it.`;
  return { size: f.size!, ink: f.ink!, both: f.both === true && n > 1, copies, pages, paper: f.paper!, finish: f.finish!, note: typeof f.note === "string" ? f.note.replace(/\s+/g, " ").trim().slice(0, 200) : "" };
}
/** "1-3,5" in a 10-page file is 4 pages. Empty means all. null means it can't be read. */
export function countPages(text: string, total: number): number | null {
  const t = text.replace(/\s+/g, "");
  if (!t) return total;
  const on = new Set<number>();
  for (const part of t.split(",")) {
    const m = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(part);
    if (!m) return null;
    const a = Number(m[1]), b = Number(m[2] ?? m[1]);
    if (a < 1 || b < a || b > total) return null;
    for (let i = a; i <= b; i++) on.add(i);
  }
  return on.size;
}
export type Price = { ok: true; total: number; lines: [string, number][] } | { ok: false; why: string };
export function priceOf(r: Rates, o: PrintOpts, total: number): Price {
  const n = countPages(o.pages, total), no = (why: string): Price => ({ ok: false, why });
  if (!n) return no("Check the page numbers");
  const each = r.page[o.size][o.ink], sheets = o.both ? Math.ceil(n / 2) : n, c = o.copies;
  if (each === null) return no(`No ${INKS[o.ink][0].toLowerCase()} ${o.size} here`);
  if (o.both && !r.both) return no("Prints on one side only");
  if (o.both && o.paper === "glossy") return no("Photo paper prints on one side only");
  const lines: [string, number][] = [[`${n * c} page${n * c === 1 ? "" : "s"} at ₹${each}`, n * c * each]];
  if (o.paper !== "plain") { const x = r.paper[o.paper]; if (x === null) return no(`No ${PAPERS[o.paper][0].toLowerCase()} here`); lines.push([PAPERS[o.paper][0], x * sheets * c]); }
  if (o.finish !== "none") { const x = r.finish[o.finish]; if (x === null) return no(`No ${{ staple: "stapling", spiral: "spiral binding", laminate: "lamination" }[o.finish]} here`); lines.push([FINISHES[o.finish][0], x * c * (o.finish === "laminate" ? sheets : 1)]); }
  return { ok: true, total: lines.reduce((t, l) => t + l[1], 0), lines };
}
/** How the job reads in the Bag, on the bill and on the shop's screen. The file's own name is never part of it. */
export const printName = (o: PrintOpts) => `Printing, ${o.size} ${INKS[o.ink][0].toLowerCase()}`;
export function printUnit(o: PrintOpts, total: number) {
  const n = countPages(o.pages, total) ?? total;
  return [`${n} page${n === 1 ? "" : "s"}`, `${o.copies} ${o.copies === 1 ? "copy" : "copies"}`, o.both && "both sides", o.paper !== "plain" && PAPERS[o.paper][0].toLowerCase(), o.finish !== "none" && FINISHES[o.finish][0].toLowerCase()].filter(Boolean).join(", ");
}
/** The lowest price of one page, for "from ₹3 a page". */
export const fromPrice = (r: Rates) => Math.min(...SIZE_KEYS.flatMap((s) => INK_KEYS.map((i) => r.page[s][i] ?? Infinity)));
