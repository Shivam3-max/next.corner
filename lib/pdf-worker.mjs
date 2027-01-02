// Reads and builds PDFs away from the website, so a huge or broken file can't freeze it. Started by lib/prints.ts.
import { parentPort, workerData } from "node:worker_threads";
import { readFile, writeFile } from "node:fs/promises";
import { PDFDocument } from "@cantoo/pdf-lib";

const A4 = [595.28, 841.89], MARGIN = 14;
const { file, pictures } = workerData;
try {
  if (pictures) {
    const d = await PDFDocument.create();
    for (const p of pictures) {
      const img = await d.embedJpg(p), wide = img.width > img.height, [w, h] = wide ? [A4[1], A4[0]] : A4;
      const k = Math.min((w - MARGIN * 2) / img.width, (h - MARGIN * 2) / img.height), pw = img.width * k, ph = img.height * k;
      d.addPage([w, h]).drawImage(img, { x: (w - pw) / 2, y: (h - ph) / 2, width: pw, height: ph });
    }
    await writeFile(file, await d.save(), { mode: 0o600 });
    parentPort.postMessage({ pages: pictures.length });
  } else {
    const d = await PDFDocument.load(await readFile(file), { ignoreEncryption: true, updateMetadata: false });
    // A file that opens without a password but limits editing still prints. One that needs a password can't be opened by the shop.
    let locked = false;
    if (d.isEncrypted) { try { await PDFDocument.load(await readFile(file), { password: "", updateMetadata: false }); } catch { locked = true; } }
    parentPort.postMessage(locked ? { locked: true } : { pages: d.getPageCount() });
  }
} catch { parentPort.postMessage({ bad: true }); }
