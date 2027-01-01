// Turns the open postal list for India into the small file the site searches.
// Get a fresh list from https://download.geonames.org/export/zip/IN.zip, unzip it, then:
//   node scripts/pincodes.mjs path/to/IN.txt
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const src = process.argv[2];
if (!src) { console.error("Give the path to IN.txt"); process.exit(1); }
const STATE = { Pondicherry: "Puducherry", "Andaman & Nicobar Islands": "Andaman and Nicobar Islands", "Jammu & Kashmir": "Jammu and Kashmir" };
const DISTRICT = { "K.V.Rangareddy": "Ranga Reddy", Giridh: "Giridih" };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function tidy(name, district, state) {
  let s = name.replace(/[`;�]/g, "").replace(/\[/g, "(").replace(/\]/g, ")").replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/(\S)\(/g, "$1 (").trim();
  s = s.replace(/[ .]+(?:[HSB]\.?\s?O\.?|PO)$/i, "").trim();
  // "Sector 23 (Chandigarh)" in Chandigarh says the city twice.
  s = s.replace(new RegExp(`\\s*\\((?:${esc(district)}|${esc(state)})\\)$`, "i"), "");
  if ((s.match(/\(/g) || []).length !== (s.match(/\)/g) || []).length) s = s.replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
  // Other brackets are old city names, office codes or misspellings. Only a direction helps anyone.
  s = (s.replace(/\s*\((?!(?:east|west|north|south|rural)\)).*\)\s*/gi, " ").trim() || s).replace(/\s+/g, " ");
  if (s.length > 4 && s === s.toUpperCase()) s = s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  return s;
}
const pins = new Map();
for (const line of readFileSync(src, "utf8").split("\n")) {
  const r = line.split("\t");
  if (!/^[1-9]\d{5}$/.test(r[1] || "")) continue;
  const state = r[1].startsWith("194") ? "Ladakh" : STATE[r[3]] ?? r[3], district = (DISTRICT[r[5]] ?? r[5]).replace(/\s*\(.*?\)/, "").trim(), place = tidy(r[2], district, state);
  if (!place) continue;
  const p = pins.get(r[1]) ?? { la: 0, ln: 0, n: 0, l: new Map() };
  p.la += +r[9]; p.ln += +r[10]; p.n++;
  const k = place.toLowerCase();
  if (!p.l.has(k)) p.l.set(k, [place, district, state]);
  pins.set(r[1], p);
}
let out = "", places = 0;
for (const [pin, p] of [...pins].sort((a, b) => a[0] - b[0])) {
  const by = new Map();
  for (const [place, d, s] of p.l.values()) { const k = d + "\t" + s; by.set(k, [...(by.get(k) ?? []), place.replace(/\|/g, "/")]); places++; }
  for (const [k, l] of by) out += [pin, (p.la / p.n).toFixed(3), (p.ln / p.n).toFixed(3), k, l.sort((a, b) => a.localeCompare(b, "en", { numeric: true })).join("|")].join("\t") + "\n";
}
const gz = gzipSync(out, { level: 9 });
writeFileSync(new URL("../public/pincodes.txt.gz", import.meta.url), gz);
console.log(`${pins.size} pin codes, ${places} places, ${(gz.length / 1048576).toFixed(2)} MB`);
