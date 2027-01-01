import { DatabaseSync } from "node:sqlite";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { BACKUPS, DATABASE, PHOTOS } from "./paths.mjs";
const OURS = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d$/;
const list = () => (existsSync(BACKUPS) ? readdirSync(BACKUPS).filter((f) => OURS.test(f)).sort() : []);
const when = (/** @type {string} */ f) => Date.parse(f.slice(0, 11) + f.slice(11).replace(/-/g, ":") + "Z");
/** True when no backup was made in the last 20 hours. */
export const backupDue = () => { const last = list().at(-1); return !last || Date.now() - when(last) > 72e6; };
/** Copies the live database and photos safely while the site runs, checks the copy, and keeps the newest 14. */
export function backup() {
  if (!existsSync(DATABASE)) throw new Error("No database at " + DATABASE);
  const dir = join(BACKUPS, new Date().toISOString().slice(0, 19).replace(/:/g, "-")), file = join(dir, "nextcorner.db");
  mkdirSync(dir, { recursive: true });
  const d = new DatabaseSync(DATABASE);
  try { d.prepare("VACUUM INTO ?").run(file); } finally { d.close(); }
  const check = new DatabaseSync(file), ok = check.prepare("PRAGMA integrity_check").get()?.integrity_check === "ok";
  check.close();
  if (!ok) { rmSync(dir, { recursive: true }); throw new Error("The backup was damaged"); }
  if (existsSync(PHOTOS)) cpSync(PHOTOS, join(dir, "photos"), { recursive: true });
  for (const f of list().slice(0, -14)) rmSync(join(BACKUPS, f), { recursive: true });
  return dir;
}
