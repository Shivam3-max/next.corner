import { homedir } from "node:os";
import { join } from "node:path";
/** Everything worth keeping lives here. On a live server it sits outside the app's own folder, because hosts often replace that folder on every update. */
export const DATA = process.env.DATA_DIR || (process.env.NODE_ENV === "production" ? join(homedir(), "nextcorner-data") : join(process.cwd(), "data"));
export const DATABASE = process.env.DATABASE_FILE || join(DATA, "nextcorner.db");
export const PHOTOS = process.env.PHOTO_DIR || join(DATA, "photos");
/** Files sent for printing. Private, short-lived, and never part of a backup. */
export const PRINTS = process.env.PRINT_DIR || join(DATA, "prints");
export const BACKUPS = process.env.BACKUP_DIR || join(DATA, "backups");
