// Makes the app icons, splash and new-order sound in mobile/assets from the Corner O. Run: node scripts/app-art.mjs
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
const out = fileURLToPath(new URL("../mobile/assets/", import.meta.url)); mkdirSync(out, { recursive: true });
const O = "M0 0V-63A62 63 0 1 1 62 0ZM62-95A28 32 0 1 0 62-31A28 32 0 1 0 62-95Z"; // 124 wide, 126 high, standing on y=0
const mark = (size, height, fill, bg) => { const k = height / 126; return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}<path fill="${fill}" fill-rule="evenodd" transform="translate(${(size - 124 * k) / 2} ${(size + height) / 2}) scale(${k})" d="${O}"/></svg>`; };
const png = (name, svg, flat) => { const s = sharp(Buffer.from(svg)); return (flat ? s.flatten().removeAlpha() : s).png({ compressionLevel: 9 }).toFile(out + name); };
await Promise.all([
  png("shopper-icon.png", mark(1024, 635, "#ff6a3d", "#2b3ff2"), true),
  png("partner-icon.png", mark(1024, 635, "#ff6a3d", "#171b3a"), true),
  png("icon-front.png", mark(1024, 430, "#ff6a3d")), png("icon-mono.png", mark(1024, 430, "#ffffff")),
  png("notice.png", mark(96, 76, "#ffffff")), png("splash.png", mark(840, 560, "#ff6a3d")),
]);
// Three rising notes, twice. Clear over shop noise, and made here so nobody else owns it.
const rate = 44100, notes = [[784, 0], [988, .16], [1319, .32], [784, .9], [988, 1.06], [1319, 1.22]], n = Math.round(rate * 2.1), d = new Int16Array(n);
for (let i = 0; i < n; i++) { let v = 0; for (const [f, at] of notes) { const t = i / rate - at; if (t > 0) v += Math.min(1, t * 200) * Math.exp(-t * 5.5) * (Math.sin(2 * Math.PI * f * t) + .35 * Math.sin(4 * Math.PI * f * t)); } d[i] = Math.max(-1, Math.min(1, v * .55)) * 32000; }
const h = Buffer.alloc(44); h.write("RIFF"); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40);
writeFileSync(out + "neworder.wav", Buffer.concat([h, Buffer.from(d.buffer)]));
