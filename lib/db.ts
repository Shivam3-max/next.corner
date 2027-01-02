import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { CATEGORIES, MASTER, STORES } from "./catalog";
import { DATABASE } from "./paths.mjs";

const FILE = DATABASE;

export function hashPass(p: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(p, salt, 32).toString("hex");
}
export function checkPass(p: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(p, salt, 32), Buffer.from(hash, "hex"));
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS corners(id INTEGER PRIMARY KEY, slug TEXT UNIQUE, name TEXT, city TEXT, pins TEXT, aliases TEXT, lat REAL, lng REAL, radius_m INTEGER, status TEXT CHECK(status IN('live','soon')));
CREATE TABLE IF NOT EXISTS stores(id INTEGER PRIMARY KEY, corner_id INTEGER REFERENCES corners(id), slug TEXT UNIQUE, name TEXT, cat TEXT, tagline TEXT, color TEXT, phone TEXT, paused INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, store_id INTEGER REFERENCES stores(id), cat TEXT, sub TEXT, name TEXT, unit TEXT, mrp INTEGER, price INTEGER CHECK(price>0), art TEXT, color TEXT, words TEXT, in_stock INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS runners(id INTEGER PRIMARY KEY, corner_id INTEGER REFERENCES corners(id), name TEXT);
CREATE TABLE IF NOT EXISTS staff(id INTEGER PRIMARY KEY, role TEXT CHECK(role IN('store','runner','admin')), ref_id INTEGER, username TEXT UNIQUE, pass TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, staff_id INTEGER REFERENCES staff(id) ON DELETE CASCADE, expires INTEGER);
CREATE TABLE IF NOT EXISTS attempts(key TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, code TEXT UNIQUE, customer TEXT, corner_id INTEGER REFERENCES corners(id), name TEXT, phone TEXT, address TEXT, note TEXT, pay TEXT CHECK(pay IN('cash','upi')), subtotal INTEGER, fee INTEGER, total INTEGER, status TEXT CHECK(status IN('placed','packing','on_the_way','delivered','cancelled')), otp TEXT, otp_tries INTEGER DEFAULT 0, slot TEXT, runner_id INTEGER REFERENCES runners(id), created_at INTEGER, delivered_at INTEGER);
CREATE INDEX IF NOT EXISTS orders_customer ON orders(customer);
CREATE TABLE IF NOT EXISTS order_stores(id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders(id), store_id INTEGER REFERENCES stores(id), status TEXT CHECK(status IN('new','accepted','ready','picked','rejected')), subtotal INTEGER);
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY, order_store_id INTEGER REFERENCES order_stores(id), product_id INTEGER, name TEXT, unit TEXT, art TEXT, color TEXT, price INTEGER, qty INTEGER, ok INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY, store_id INTEGER REFERENCES stores(id), customer TEXT, body TEXT, reply TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS swaps(id INTEGER PRIMARY KEY, order_item_id INTEGER UNIQUE REFERENCES order_items(id), store_id INTEGER, reason TEXT, status TEXT DEFAULT 'open', created_at INTEGER);
CREATE TABLE IF NOT EXISTS waitlist(id INTEGER PRIMARY KEY, area TEXT, phone TEXT, created_at INTEGER, UNIQUE(area, phone));
CREATE TABLE IF NOT EXISTS phone_codes(customer TEXT PRIMARY KEY, phone TEXT, hash TEXT, expires INTEGER, tries INTEGER DEFAULT 0, verified INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS payouts(id INTEGER PRIMARY KEY, store_id INTEGER REFERENCES stores(id), orders INTEGER, amount INTEGER, method TEXT CHECK(method IN('cash','upi','bank')), ref TEXT, created_at INTEGER, voided_at INTEGER);
CREATE TABLE IF NOT EXISTS handovers(id INTEGER PRIMARY KEY, runner_id INTEGER REFERENCES runners(id), amount INTEGER CHECK(amount>0), created_at INTEGER, voided_at INTEGER);
CREATE TABLE IF NOT EXISTS store_fees(id INTEGER PRIMARY KEY, store_id INTEGER REFERENCES stores(id), amount INTEGER, method TEXT CHECK(method IN('cash','online')), ref TEXT, starts INTEGER, ends INTEGER, created_at INTEGER, voided_at INTEGER);
CREATE TABLE IF NOT EXISTS fee_orders(rzp_order TEXT PRIMARY KEY, store_id INTEGER REFERENCES stores(id), rupees INTEGER, created_at INTEGER, fee_id INTEGER);
CREATE INDEX IF NOT EXISTS store_fees_store ON store_fees(store_id);
CREATE TABLE IF NOT EXISTS applications(id INTEGER PRIMARY KEY, corner_id INTEGER, area TEXT, shop TEXT, owner TEXT, phone TEXT, cat TEXT, status TEXT DEFAULT 'new', created_at INTEGER);
CREATE TABLE IF NOT EXISTS runner_spots(runner_id INTEGER PRIMARY KEY REFERENCES runners(id), lat REAL, lng REAL, at INTEGER);
CREATE TABLE IF NOT EXISTS trackers(token TEXT PRIMARY KEY, runner_id INTEGER REFERENCES runners(id), expires INTEGER);
CREATE TABLE IF NOT EXISTS devices(token TEXT PRIMARY KEY, app TEXT CHECK(app IN('shopper','partner')), customer TEXT, staff_id INTEGER, session TEXT, seen INTEGER);
CREATE TABLE IF NOT EXISTS accounts(phone TEXT PRIMARY KEY, customer TEXT UNIQUE, created_at INTEGER);
CREATE TABLE IF NOT EXISTS pay_to(store_id INTEGER PRIMARY KEY REFERENCES stores(id), name TEXT, upi TEXT, account TEXT, ifsc TEXT, changes INTEGER DEFAULT 0, at INTEGER);
CREATE TABLE IF NOT EXISTS links(device TEXT PRIMARY KEY, customer TEXT);
CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, at INTEGER, staff_id INTEGER, who TEXT, what TEXT, corner_id INTEGER, store_id INTEGER);
CREATE INDEX IF NOT EXISTS activity_store ON activity(store_id);
CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY, corner_id INTEGER, area TEXT, staff_id INTEGER, shop TEXT, owner TEXT, phone TEXT, cat TEXT, address TEXT, status TEXT CHECK(status IN('new','interested','later','no','joined')), next_at INTEGER, store_id INTEGER, created_at INTEGER, updated_at INTEGER);
CREATE INDEX IF NOT EXISTS leads_staff ON leads(staff_id);
CREATE TABLE IF NOT EXISTS visits(id INTEGER PRIMARY KEY, lead_id INTEGER REFERENCES leads(id), staff_id INTEGER, who TEXT, status TEXT, note TEXT, at INTEGER);
CREATE INDEX IF NOT EXISTS visits_lead ON visits(lead_id);
CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY, store_id INTEGER, who TEXT, body TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS cash_ins(id INTEGER PRIMARY KEY, staff_id INTEGER REFERENCES staff(id), amount INTEGER CHECK(amount>0), who TEXT, created_at INTEGER, voided_at INTEGER);
CREATE TABLE IF NOT EXISTS searches(day INTEGER, corner_id INTEGER, q TEXT, found INTEGER, n INTEGER, PRIMARY KEY(day,corner_id,q));
CREATE TABLE IF NOT EXISTS print_jobs(id INTEGER PRIMARY KEY AUTOINCREMENT, customer TEXT, corner_id INTEGER, store_id INTEGER, file TEXT, name TEXT, pages INTEGER CHECK(pages>0), opts TEXT, order_id INTEGER, created_at INTEGER, gone_at INTEGER);
CREATE INDEX IF NOT EXISTS print_jobs_customer ON print_jobs(customer);
CREATE INDEX IF NOT EXISTS orders_made ON orders(created_at);
`;

function passcode(name: string, demo: string) {
  const v = process.env[name];
  if (v) return v;
  if (process.env.NODE_ENV === "production") throw new Error(`Set ${name} before the first start`);
  return demo;
}

/** Made-up shops are for trying the platform. A live server starts with the admin login only. */
const demoShops = () => process.env.DEMO_SHOPS ? process.env.DEMO_SHOPS === "1" : process.env.NODE_ENV !== "production";

function seed(d: DatabaseSync) {
  if (!demoShops()) { d.prepare("INSERT INTO staff(role,ref_id,username,pass) VALUES('admin',NULL,'admin',?)").run(hashPass(passcode("DEMO_ADMIN_PASSCODE", "corner-admin-23"))); return; }
  const pass = {
    admin: hashPass(passcode("DEMO_ADMIN_PASSCODE", "corner-admin-23")),
    store: hashPass(passcode("DEMO_STORE_PASSCODE", "corner-store-23")),
    runner: hashPass(passcode("DEMO_RUNNER_PASSCODE", "corner-runner-23")),
  };
  const corner = d.prepare("INSERT INTO corners(slug,name,city,pins,aliases,lat,lng,radius_m,status) VALUES(?,?,?,?,?,?,?,?,?)");
  // Centre points are approximate; set the exact ones when a Corner is surveyed.
  const live = Number(corner.run("sector-23", "Sector 23 Corner", "Chandigarh", '["160023"]', "sector 23|sec 23|23", 30.7415, 76.768, 1200, "live").lastInsertRowid);
  corner.run("sector-22", "Sector 22 Corner", "Chandigarh", '["160022"]', "sector 22|sec 22|22", 30.7325, 76.7735, 900, "soon");

  const staff = d.prepare("INSERT INTO staff(role,ref_id,username,pass) VALUES(?,?,?,?)");
  staff.run("admin", null, "admin", pass.admin);
  const r = d.prepare("INSERT INTO runners(corner_id,name) VALUES(?,?)").run(live, "Sector 23 Runner");
  staff.run("runner", Number(r.lastInsertRowid), "runner-23", pass.runner);

  const store = d.prepare("INSERT INTO stores(corner_id,slug,name,cat,tagline,color,listed) VALUES(?,?,?,?,?,?,1)");
  const prod = d.prepare("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words,master_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
  // Made-up shops start with a paid year, because a shop that has never paid stays closed.
  const now = Date.now(), fee = d.prepare("INSERT INTO store_fees(store_id,amount,method,ref,starts,ends,created_at) VALUES(?,1999,'cash','Demo',?,?,?)");
  for (const s of STORES) {
    const id = Number(store.run(live, s.slug, s.name, s.cat, s.tagline, s.color).lastInsertRowid);
    staff.run("store", id, s.slug, pass.store);
    fee.run(id, now, now + 365 * 864e5, now);
    for (const m of MASTER) if (m.store === s.slug) prod.run(id, m.cat, m.sub, m.name, m.unit, m.mrp, m.price, m.pic, CATEGORIES.find((c) => c.key === m.cat)!.color, m.words, m.id);
  }
}

/** Upgrades databases made before a column existed. */
function addColumn(d: DatabaseSync, table: string, def: string) {
  const has = d.prepare(`SELECT 1 x FROM pragma_table_info(?) WHERE name=?`).get(table, def.split(" ")[0]);
  if (!has) d.exec(`ALTER TABLE ${table} ADD COLUMN ${def}`);
  return !has;
}

function open() {
  mkdirSync(dirname(FILE), { recursive: true });
  const d = new DatabaseSync(FILE);
  d.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;");
  d.exec(SCHEMA);
  addColumn(d, "products", "photo TEXT");
  addColumn(d, "stores", "photo TEXT");
  addColumn(d, "products", "master_id TEXT");
  addColumn(d, "staff", "off INTEGER DEFAULT 0");
  addColumn(d, "order_stores", "payout_id INTEGER");
  for (const c of ["lat REAL", "lng REAL"]) { addColumn(d, "stores", c); addColumn(d, "orders", c); }
  for (const c of ["opens INTEGER", "closes INTEGER", "off_days TEXT", "owner TEXT", "address TEXT", "sent_at INTEGER", "review_note TEXT"]) addColumn(d, "stores", c);
  // Shops from before this rule were already approved by Admin, so they stay visible.
  if (addColumn(d, "stores", "listed INTEGER NOT NULL DEFAULT 0")) d.exec("UPDATE stores SET listed=1");
  for (const c of ["paid_at INTEGER", "paid_how TEXT", "paid_ref TEXT", "matched_at INTEGER", "rzp_order TEXT", "refund_due INTEGER DEFAULT 0", "refunded_at INTEGER"]) addColumn(d, "orders", c);
  addColumn(d, "corners", "demo INTEGER NOT NULL DEFAULT 0");
  // Team members are admin rows with a job. The owner has none. Code asking for plain "admin" gets only the owner.
  for (const c of ["job TEXT", "name TEXT", "phone TEXT", "perms TEXT", "corners TEXT", "target INTEGER", "must_change INTEGER NOT NULL DEFAULT 0", "seen_at INTEGER"]) addColumn(d, "staff", c);
  for (const c of ["created_at INTEGER", "created_by INTEGER"]) addColumn(d, "stores", c);
  // prints: Admin lets this shop print. prints_off: the shop paused it. print_rates: its prices.
  for (const c of ["prints INTEGER NOT NULL DEFAULT 0", "prints_off INTEGER NOT NULL DEFAULT 0", "print_rates TEXT"]) addColumn(d, "stores", c);
  for (const c of ["accepted_at INTEGER", "ready_at INTEGER", "picked_at INTEGER"]) addColumn(d, "order_stores", c);
  // held_by: the team member still carrying this cash. to_check: typed in by hand, not yet seen in the bank.
  for (const c of ["held_by INTEGER", "by_staff INTEGER", "to_check INTEGER NOT NULL DEFAULT 0"]) addColumn(d, "store_fees", c);
  d.exec("UPDATE orders SET paid_at=delivered_at,paid_how=pay WHERE status='delivered' AND paid_at IS NULL");
  d.exec("BEGIN IMMEDIATE");
  try {
    if (!(d.prepare("SELECT count(*) n FROM staff").get() as { n: number }).n) seed(d);
    d.exec("COMMIT");
  } catch (e) { d.exec("ROLLBACK"); throw e; }
  return d;
}

const g = globalThis as unknown as { __nc?: DatabaseSync };
export const db = () => (g.__nc ??= open());

type V = string | number | null;
// Rows are copied into plain objects so they can cross to client components.
export const all = <T>(sql: string, ...p: V[]) => db().prepare(sql).all(...p).map((r) => ({ ...r })) as T[];
export const get = <T>(sql: string, ...p: V[]) => { const r = db().prepare(sql).get(...p); return r ? ({ ...r } as T) : undefined; };
export const run = (sql: string, ...p: V[]) => db().prepare(sql).run(...p);
export function tx<T>(fn: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try { const r = fn(); db().exec("COMMIT"); return r; }
  catch (e) { db().exec("ROLLBACK"); throw e; }
}
