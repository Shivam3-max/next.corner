import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { UserError } from "./orders";

const DIR = process.env.PHOTO_DIR || join(process.cwd(), "data", "photos");
const NAME = /^[a-f0-9]{24}\.webp$/;

/** Re-draws every upload as a clean WebP. This removes location data and rejects anything that isn't a picture. */
export async function savePhoto(file: File, shape: "product" | "shop") {
  if (!file?.size) throw new UserError("Choose a photo first.");
  if (file.size > 8 * 1024 * 1024) throw new UserError("This photo is too big. Keep it under 8 MB.");
  let out: Buffer;
  try {
    const img = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 }).rotate();
    const f = (await img.metadata()).format;
    if (!f || !["jpeg", "png", "webp"].includes(f)) throw new Error("type");
    out = await (shape === "product" ? img.resize(700, 700, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }) : img.resize(1000, 600, { fit: "cover" })).webp({ quality: 82 }).toBuffer();
  } catch { throw new UserError("We couldn't open this photo. Use a JPG, PNG or WebP picture."); }
  const name = randomBytes(12).toString("hex") + ".webp";
  await mkdir(DIR, { recursive: true });
  await writeFile(join(DIR, name), out);
  return name;
}
export async function dropPhoto(name: string | null | undefined) { if (name && NAME.test(name)) await rm(join(DIR, name), { force: true }); }
export async function readPhoto(name: string) { if (!NAME.test(name)) return null; try { return await readFile(join(DIR, name)); } catch { return null; } }
