// A live server backs itself up once a day. Run this for an extra copy: npm run backup
// On a live server, run it with NODE_ENV=production so it finds the live data.
import { backup } from "../lib/backup.mjs";
try { console.log("Backed up to " + backup()); } catch (e) { console.error(e.message); process.exit(1); }
