import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { checkPass, get } from "./db";
import { settings, upiOk } from "./settings";
import { otpRequired, razorpayLive } from "./services";
const n = (sql: string) => get<{ n: number }>(sql)!.n;
/** What still stands between this server and real shoppers. "must" items should all be done first. */
export function readyList() {
  const s = settings(), admin = get<{ pass: string }>("SELECT pass FROM staff WHERE role='admin'")!, dir = process.env.BACKUP_DIR || join(process.cwd(), "data", "backups");
  const fresh = existsSync(dir) && readdirSync(dir).some((f) => Date.now() - Date.parse(f.slice(0, 10)) < 2 * 864e5);
  return [
    { ok: upiOk(s.upi), must: true, t: "UPI ID for your scanner", d: "Runners and shops can't pay by UPI without it" },
    { ok: !!(s.business && s.address && s.phone && s.email), must: true, t: "Business name, address and support contact", d: "Shown on receipts and the contact page" },
    { ok: !["corner-admin-23", process.env.DEMO_ADMIN_PASSCODE || ""].some((p) => p && checkPass(p, admin.pass)), must: true, t: "Your own admin passcode", d: "Change the starting one under Logins" },
    { ok: !n("SELECT count(*) n FROM staff WHERE username='fresh-basket'"), must: true, t: "No made-up shops", d: "This server was started with demo shops. Start the live one fresh" },
    { ok: process.env.NODE_ENV === "production", must: true, t: "Running on the live server", d: "This is the test version on a computer" },
    { ok: n("SELECT count(*) n FROM corners WHERE status='live'") > 0, must: true, t: "One open Corner", d: "Needs at least one shop and one Runner" },
    { ok: fresh, must: true, t: "Daily backup", d: "No backup from the last two days was found" },
    { ok: otpRequired(), must: true, t: "Mobile number check", d: "Stops fake orders. Needs MSG91 keys" },
    { ok: razorpayLive(), must: false, t: "Online payment, with live keys", d: "Cash and your scanner work without it" },
  ];
}
