// Writes every logo file and app icon from the shapes in components/Logo.tsx: node scripts/brand.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const src = readFileSync("components/Logo.tsx", "utf8"), L = Object.fromEntries([...src.matchAll(/^const ([NEROXTC]) = "([^"]+)"/gm)].map((m) => [m[1], m[2]]));
const list = (n) => [...src.match(new RegExp(`const ${n}.*= (\\[\\[.*\\]\\]);`))[1].matchAll(/\[(\w), (\d+)\]/g)].map((m) => [m[1], +m[2]]);
const word = (w, x, y, ink, o) => w.map(([l, at]) => `<path fill="${l === "O" ? o : ink}" fill-rule="evenodd" transform="translate(${x + at} ${y})" d="${L[l]}"/>`).join("");
const NEXT = list("NEXT"), CORNER = list("CORNER"), svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><title>NextCorner</title>${body}</svg>`;
const out = "brand/corner-o/"; mkdirSync(out, { recursive: true });
const INK = "#171b3a", CORAL = "#ff6a3d", BLUE = "#2b3ff2", WHITE = "#fff";
for (const [n, ink, o] of [["ink", INK, CORAL], ["white", WHITE, CORAL], ["one-colour-black", "#000", "#000"], ["one-colour-white", WHITE, WHITE]]) {
  const line = svg("0 -162 1172 164", word(NEXT, 0, 0, ink, o) + word(CORNER, 487, 0, ink, o)), two = svg("0 -162 685 330", word(NEXT, 0, 0, ink, o) + word(CORNER, 0, 166, ink, o));
  writeFileSync(`${out}one-line-${n}.svg`, line); writeFileSync(`${out}two-line-${n}.svg`, two);
  await sharp(Buffer.from(line), { density: 150 }).resize({ width: 2400 }).png().toFile(`${out}one-line-${n}.png`); await sharp(Buffer.from(two), { density: 220 }).resize({ width: 2000 }).png().toFile(`${out}two-line-${n}.png`);
}
// s = how much of the square the pin fills, r = corner rounding. Phones cut their own corners, so most icons are full squares.
const icon = (s, r) => { const k = (200 * s) / 126, x = 100 - 62 * k, y = 100 + 63 * k; return svg("0 0 200 200", `<rect width="200" height="200" rx="${r}" fill="${BLUE}"/><path fill="${CORAL}" fill-rule="evenodd" transform="translate(${x} ${y}) scale(${k})" d="${L.O}"/>`); };
writeFileSync(`${out}app-icon.svg`, icon(0.62, 50));
const png = (s, r, px, f) => sharp(Buffer.from(icon(s, r)), { density: 400 }).resize(px, px).png().toFile(f);
await Promise.all([png(0.62, 0, 180, "public/icon-180.png"), png(0.66, 46, 192, "public/icon-192.png"), png(0.66, 46, 512, "public/icon-512.png"), png(0.5, 0, 512, "public/icon-mask.png"), png(0.62, 0, 1024, `${out}app-icon-1024.png`)]);
console.log("Done: " + out);
