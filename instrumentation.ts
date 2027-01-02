/** Runs once when the server starts. A live server makes its own daily backup, so nobody has to remember. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { backup, backupDue } = await import("./lib/backup.mjs"), { existsSync } = await import("node:fs"), { DATABASE } = await import("./lib/paths.mjs");
  const run = () => { try { if (existsSync(DATABASE) && backupDue()) console.log("Backed up to " + backup()); } catch (e) { console.error("Backup failed", e); } };
  setTimeout(async () => { try { (await import("./lib/pins")).warmPins(); } catch (e) { console.error("Pin code list failed", e); } }, 1500).unref();
  setTimeout(async () => { try { (await import("./lib/demo")).firstDemo(); } catch (e) { console.error("Demo Corner failed", e); } }, 4000).unref();
  // Files sent for printing are private, so the ones whose time is up go every hour.
  const sweep = async () => { try { (await import("./lib/prints")).sweepPrints(); } catch (e) { console.error("Deleting print files failed", e); } };
  setTimeout(sweep, 30_000).unref(); setInterval(sweep, 36e5).unref();
  setTimeout(run, 60_000).unref(); setInterval(run, 36e5).unref();
}
