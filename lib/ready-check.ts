import { existsSync, readdirSync } from "node:fs";
import { BACKUPS } from "./paths.mjs";
import { checkPass, get } from "./db";
import { settings, upiOk } from "./settings";
import { otpRequired, razorpayLive } from "./services";
const n = (sql: string) => get<{ n: number }>(sql)!.n;
/** What still stands between this server and real shoppers. "must" items should all be done first. */
export function readyList() {
  const s = settings(), admin = get<{ pass: string }>("SELECT pass FROM staff WHERE role='admin'")!, dir = BACKUPS;
  const fresh = existsSync(dir) && readdirSync(dir).some((f) => Date.now() - Date.parse(f.slice(0, 10)) < 2 * 864e5);
  return [
    { ok: upiOk(s.upi), must: true, t: "UPI ID for your scanner", d: "Runners and shops can't pay by UPI without it" },
    { ok: !!(s.business && s.address && s.phone && s.email), must: true, t: "Business name, address and support contact", d: "Shown on receipts and the contact page" },
    { ok: !["corner-admin-23", process.env.DEMO_ADMIN_PASSCODE || ""].some((p) => p && checkPass(p, admin.pass)), must: true, t: "Your own admin passcode", d: "Change the starting one under Logins" },
    { ok: !n("SELECT count(*) n FROM staff WHERE username='fresh-basket'"), must: true, t: "No made-up shops", d: "This server was started with demo shops. Start the live one fresh" },
    { ok: process.env.NODE_ENV === "production", must: true, t: "Running on the live server", d: "This is the test version on a computer" },
    { ok: n("SELECT count(*) n FROM corners WHERE status='live' AND demo=0") > 0, must: true, t: "One open Corner", d: "Needs at least one shop and one Runner" },
    { ok: fresh, must: true, t: "Daily backup", d: "The live server makes one by itself within an hour or so of starting" },
    { ok: otpRequired(), must: true, t: "Mobile number check", d: "Stops fake orders. Needs MSG91 keys" },
    { ok: !n("SELECT count(*) n FROM stores s JOIN corners c ON c.id=s.corner_id WHERE c.status='live' AND c.demo=0 AND s.lat IS NULL"), must: false, t: "Every shop on the map", d: "Guides Runners to the door. Set it on each shop's page" },
    { ok: !!process.env.GOOGLE_MAPS_BROWSER_KEY, must: false, t: "Google Maps on screen", d: "Live Runner map and door point. Distances work without it" },
    { ok: razorpayLive(), must: false, t: "Online payment, with live keys", d: "Cash and your scanner work without it" },
  ];
}
