// Copies the live database and uploaded photos safely while the site runs. Run once a day: node scripts/backup.mjs
import { DatabaseSync } from "node:sqlite";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
const db = process.env.DATABASE_FILE || join(process.cwd(), "data", "nextcorner.db");
const photos = process.env.PHOTO_DIR || join(process.cwd(), "data", "photos");
const root = process.env.BACKUP_DIR || join(process.cwd(), "data", "backups");
if (!existsSync(db)) { console.error("No database at " + db); process.exit(1); }
const name = new Date().toISOString().slice(0, 19).replace(/:/g, "-"), dir = join(root, name);
mkdirSync(dir, { recursive: true });
const d = new DatabaseSync(db);
d.prepare("VACUUM INTO ?").run(join(dir, "nextcorner.db")); d.close();
const check = new DatabaseSync(join(dir, "nextcorner.db"));
if (check.prepare("PRAGMA integrity_check").get().integrity_check !== "ok") { console.error("Backup is damaged"); process.exit(1); }
check.close();
if (existsSync(photos)) cpSync(photos, join(dir, "photos"), { recursive: true });
// Keeps the newest 14 and removes only folders this script named.
const old = readdirSync(root).filter((f) => /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d$/.test(f)).sort().slice(0, -14);
for (const f of old) rmSync(join(root, f), { recursive: true });
console.log("Backed up to " + dir);
