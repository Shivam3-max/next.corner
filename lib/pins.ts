import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { DATA } from "./paths.mjs";

/** Every pin code in India with its place names. Kept apart from the shop database: it is a copy of open
    data that can be rebuilt at any time, so it never makes the daily backup bigger. */
export type Place = { pin: string; place: string; district: string; state: string; more?: number; /** Middle of the district, good enough to open a map on the right city. */ lat?: number; lng?: number };
export type PinInfo = { pin: string; places: string[]; district: string; state: string; lat: number; lng: number; mixed: boolean };
const SOURCE = process.env.PINCODES_FILE || join(process.cwd(), "public", "pincodes.txt.gz");

function build(file: string) {
  mkdirSync(dirname(file), { recursive: true });
  // Built beside the final name, then moved, so a half-built file is never read.
  const tmp = `${file}.${process.pid}`;
  rmSync(tmp, { force: true });
  const d = new DatabaseSync(tmp);
  d.exec("PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; CREATE TABLE places(id INTEGER PRIMARY KEY, pin TEXT, place TEXT, district TEXT, state TEXT, lat REAL, lng REAL); CREATE VIRTUAL TABLE words USING fts5(t, content='', tokenize='unicode61 remove_diacritics 2', prefix='2 3'); BEGIN");
  const a = d.prepare("INSERT INTO places VALUES(?,?,?,?,?,?,?)"), b = d.prepare("INSERT INTO words(rowid,t) VALUES(?,?)");
  let id = 0;
  for (const line of gunzipSync(readFileSync(SOURCE)).toString("utf8").split("\n")) {
    if (!line) continue;
    const [pin, lat, lng, district, state, list] = line.split("\t");
    for (const place of list.split("|")) { a.run(++id, pin, place, district, state, +lat, +lng); b.run(id, `${place} ${district} ${state}`); }
  }
  d.exec("CREATE INDEX places_pin ON places(pin); COMMIT"); d.close();
  renameSync(tmp, file);
}
const g = globalThis as unknown as { __pins?: DatabaseSync };
function pins() {
  if (g.__pins) return g.__pins;
  const file = join(DATA, `pincodes-${statSync(SOURCE).size}.db`);
  if (!existsSync(file)) build(file);
  return (g.__pins = new DatabaseSync(file, { readOnly: true }));
}
/** Called as the server starts, so the first shopper never waits for the list to be built. */
export const warmPins = () => { pins(); };

export const pinIn = (text: string) => text.match(/(?<!\d)[1-9]\d{2}\s?\d{3}(?!\d)/)?.[0].replace(/\s/, "") ?? null;

export function pinInfo(pin: string): PinInfo | null {
  const r = pins().prepare("SELECT * FROM places WHERE pin=? ORDER BY id").all(pin) as (Place & { lat: number; lng: number })[];
  if (!r.length) return null;
  // A few pin codes cross a district line. Use the district most of its places are in.
  const top = (k: "district" | "state") => Object.entries(r.reduce<Record<string, number>>((t, x) => ({ ...t, [x[k]]: (t[x[k]] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0][0];
  return { pin, places: r.map((x) => x.place), district: top("district"), state: top("state"), lat: r[0].lat, lng: r[0].lng, mixed: new Set(r.map((x) => x.district)).size > 1 };
}
/** One line a person can recognise: "Sector 23, Chandigarh 160023". */
export function placeLine(pin: string, place?: string) {
  const i = pinInfo(pin);
  if (!i) return null;
  const at = place ? (pins().prepare("SELECT district,state FROM places WHERE pin=? AND place=?").get(pin, place) as Place | undefined) : undefined;
  const name = at ? place! : i.places.length === 1 ? i.places[0] : "", bits = [name, at?.district ?? (i.mixed ? "" : i.district), at?.state ?? i.state].filter(Boolean);
  return bits.filter((b, n) => bits.findIndex((x) => x.toLowerCase() === b.toLowerCase()) === n).join(", ") + " " + pin;
}

/** `near` puts places close to our own Corners first, because many villages share a city's name. */
export function suggest(text: string, limit = 8, near?: { lat: number; lng: number }): Place[] {
  const q = text.trim().slice(0, 80), digits = q.replace(/\s/g, "");
  if (/^\d{3,6}$/.test(digits)) {
    if (digits.length === 6) return pins().prepare("SELECT pin,place,district,state FROM places WHERE pin=? ORDER BY id LIMIT ?").all(digits, 60).map((r) => ({ ...r })) as Place[];
    return pins().prepare("SELECT pin,min(id) id,place,district,state,count(*)-1 more FROM places WHERE pin>=? AND pin<? GROUP BY pin ORDER BY pin LIMIT ?").all(digits.padEnd(6, "0"), String(+digits + 1).padEnd(6, "0"), limit).map((r) => ({ pin: r.pin, place: r.place, district: r.district, state: r.state, more: r.more })) as Place[];
  }
  const words = q.toLowerCase().replace(/\bsec\b/g, "sector").match(/[\p{L}\p{N}]+/gu)?.filter((w) => !/^\d{6}$/.test(w)).slice(0, 6) ?? [];
  if (!words.length || words.join("").length < 2) return [];
  // Numbers must match in full: "sector 2" should not offer Sector 23 first.
  const find = pins().prepare("SELECT p.pin,p.place,p.district,p.state,p.lat,p.lng FROM words w JOIN places p ON p.id=w.rowid WHERE words MATCH ? LIMIT 3000");
  let rows: (Place & { lat: number; lng: number })[] = [];
  // "Andheri West" is not in the postal list but "Andheri" is, so drop words from the end until something fits.
  while (words.length && !rows.length) { rows = find.all(words.map((w) => (/^\d+$/.test(w) ? `"${w}"` : `"${w}"*`)).join(" ")) as typeof rows; if (!rows.length) words.pop(); }
  const head = words.join(" "), plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const score = (r: Place) => { const p = plain(r.place), d = plain(r.district); return p === head || d === head ? 0 : p.startsWith(head + " ") || p.endsWith(" " + head) ? 1 : p.startsWith(head) ? 3 : p.startsWith(words[0]) ? 4 : p.includes(head) ? 5 : 6; };
  const far = (r: { lat: number; lng: number }) => (near ? Math.round(Math.hypot(r.lat - near.lat, r.lng - near.lng) * 2) : 0);
  return rows.map((r) => ({ r, s: score(r), d: far(r) })).sort((a, b) => a.s - b.s || a.d - b.d || a.r.place.length - b.r.place.length || a.r.pin.localeCompare(b.r.pin)).slice(0, limit).map(({ r }) => ({ pin: r.pin, place: r.place, district: r.district, state: r.state, lat: r.lat, lng: r.lng }));
}
