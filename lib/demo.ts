import { randomBytes } from "node:crypto";
import { CATEGORIES, MASTER, type Master } from "./catalog";
import { get, hashPass, run, tx } from "./db";
import { recordFee } from "./money";
import { UserError } from "./orders";
import type { Rates } from "./print";
import { listReady } from "./ready";
import { approve, createShop, openCorner, sendForApproval } from "./shops";

/* A practice Corner for showing NextCorner to people. It opens only with the pin code 000000, which is not a real one.
   Its shops go through the same steps as real ones. Its money and orders stay out of the real totals. */
export const DEMO_PIN = "000000";
const AT = { lat: 30.7412, lng: 76.7822 };
/** Made-up names. Each category has enough shops to share its products. */
const SHOPS: Record<string, string[]> = {
  produce: ["Green Basket", "Orchard Lane", "Daily Harvest"], dairy: ["Morning Milk", "Cream & Crust", "Meadow Dairy"],
  grocery: ["Pantry House", "Cornerstone Grocers", "Everyday Mart", "Spice & Grain", "Snack Street", "Family Stores"],
  bakery: ["Golden Oven", "Sweet Square"], meat: ["Sunrise Eggs"], health: ["Wellness Counter", "CareWell Pharmacy"], beauty: ["Glow Studio", "Fresh Face"],
  petbaby: ["Little Paws & Toes", "Tiny Steps"], home: ["Kitchen & Co", "Homely"], gadgets: ["Gadget Dock", "Charge Point"],
  electrical: ["Bright Switch"], hardware: ["Fix & Fit"], stationery: ["Paper Trail", "Gift Shelf"], flowers: ["Petal & Flame"],
};
/** These two stop at the last step, so Admin has something to approve while showing the demo. */
const WAITING: [string, string][] = [["bakery", "Cake Corner Trial"], ["electrical", "Lamp Lane Trial"]];
const HOURS = [[480, 1320], [480, 1320], [540, 1260]];

const DEMO_RATES: Rates = { page: { A4: { bw: 3, colour: 10 }, A3: { bw: 10, colour: 30 }, A5: { bw: 2, colour: 7 }, Legal: { bw: 4, colour: 12 } }, paper: { thick: 2, glossy: 15, card: 8 }, finish: { staple: 0, spiral: 40, laminate: 20 }, both: true };

/** Every product of a category goes to exactly one of its shops. Sizes of one product stay together. */
export function shares(cat: string, n: number): Master[][] {
  const out: Master[][] = Array.from({ length: n }, () => []), seen = new Map<string, number>();
  for (const m of MASTER.filter((x) => x.cat === cat).sort((a, b) => a.sub.localeCompare(b.sub))) {
    if (!seen.has(m.name)) seen.set(m.name, seen.size % n);
    out[seen.get(m.name)!].push(m);
  }
  return out;
}
const mark = (v: string) => run("INSERT INTO settings(key,value) VALUES('demo',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", v);
const wipe = () => {
  const c = "(SELECT id FROM corners WHERE demo=1)", s = `(SELECT id FROM stores WHERE corner_id IN ${c})`, r = `(SELECT id FROM runners WHERE corner_id IN ${c})`, o = `(SELECT id FROM orders WHERE corner_id IN ${c})`, x = `(SELECT id FROM order_stores WHERE order_id IN ${o})`;
  const who = `(SELECT id FROM staff WHERE (role='store' AND ref_id IN ${s}) OR (role='runner' AND ref_id IN ${r}))`;
  for (const q of [`swaps WHERE order_item_id IN (SELECT id FROM order_items WHERE order_store_id IN ${x})`, `order_items WHERE order_store_id IN ${x}`, `order_stores WHERE order_id IN ${o}`, `orders WHERE corner_id IN ${c}`,
    `payouts WHERE store_id IN ${s}`, `handovers WHERE runner_id IN ${r}`, `runner_spots WHERE runner_id IN ${r}`, `trackers WHERE runner_id IN ${r}`, `questions WHERE store_id IN ${s}`, `store_fees WHERE store_id IN ${s}`, `fee_orders WHERE store_id IN ${s}`,
    `print_jobs WHERE corner_id IN ${c}`, `pay_to WHERE store_id IN ${s}`, `notes WHERE store_id IN ${s}`, `activity WHERE corner_id IN ${c}`, `leads WHERE corner_id IN ${c}`, `searches WHERE corner_id IN ${c}`, `products WHERE store_id IN ${s}`, `devices WHERE staff_id IN ${who}`, `staff WHERE id IN ${who}`, `runners WHERE corner_id IN ${c}`, `stores WHERE corner_id IN ${c}`, `applications WHERE corner_id IN ${c}`, "corners WHERE demo=1"]) run("DELETE FROM " + q);
};
export const removeDemo = () => tx(() => { wipe(); mark("removed"); });

/** Builds the demo from nothing. Anything left from an earlier demo goes first. */
export function makeDemo() {
  tx(() => {
    const busy = get<{ value: string }>("SELECT value FROM settings WHERE key='demo'")?.value;
    if (busy?.startsWith("making:") && Date.now() - Number(busy.slice(7)) < 6e4) throw new UserError("The demo is being made. Try again in a minute.");
    wipe(); mark("making:" + Date.now());
  });
  const corner = Number(run("INSERT INTO corners(slug,name,city,pins,aliases,lat,lng,radius_m,status,demo) VALUES('demo','Demo Corner','Chandigarh',?,'',?,?,1200,'soon',1)", JSON.stringify([DEMO_PIN]), AT.lat, AT.lng).lastInsertRowid);
  const runner = Number(run("INSERT INTO runners(corner_id,name) VALUES(?,'Demo Runner')", corner).lastInsertRowid);
  // Nobody knows these passcodes. Admin presses New passcode to get one.
  const secret = () => randomBytes(18).toString("base64url");
  let n = 0;
  const shop = (cat: string, name: string, picks: Master[], list: boolean) => {
    const i = ++n, [opens, closes] = HOURS[i % HOURS.length], turn = i * 2.4, far = 0.0015 + 0.00018 * i;
    const login = createShop({ cornerId: corner, shop: name, owner: "Demo Owner", phone: String(i).padStart(10, "0"), cat, passcode: secret() });
    const id = get<{ r: number }>("SELECT ref_id r FROM staff WHERE id=?", login)!.r;
    run("UPDATE stores SET address=?,opens=?,closes=?,lat=?,lng=?,tagline=? WHERE id=?", `Shop ${i}, Demo Market`, opens, closes, AT.lat + far * Math.sin(turn), AT.lng + far * Math.cos(turn), "Demo shop", id);
    listReady(id, picks.map((m) => ({ id: m.id, mrp: m.mrp, price: m.price })));
    recordFee(id, "cash", ""); sendForApproval(id);
    if (list) approve(id);
  };
  for (const c of CATEGORIES) { const names = SHOPS[c.key], parts = shares(c.key, names.length); names.forEach((name, i) => shop(c.key, name, parts[i], true)); }
  for (const [cat, name] of WAITING) shop(cat, name, shares(cat, 1)[0].slice(0, 6), false);
  run("INSERT INTO staff(role,ref_id,username,pass) VALUES('runner',?,'demo-runner',?)", runner, hashPass(secret()));
  openCorner(corner); demoPrinting(); mark("ready");
}
/** One demo shop prints, so the service can be shown. Done once, so switching it off in Admin stays. */
function demoPrinting() {
  const id = get<{ id: number }>("SELECT s.id FROM stores s JOIN corners c ON c.id=s.corner_id WHERE c.demo=1 AND s.name='Paper Trail' AND s.print_rates IS NULL")?.id;
  if (id) run("UPDATE stores SET prints=1,print_rates=? WHERE id=?", JSON.stringify(DEMO_RATES), id);
}
/** Once per server database. If Admin removes the demo it stays removed. */
export function firstDemo() { if (!get("SELECT 1 x FROM settings WHERE key='demo' AND value IN('ready','removed')")) makeDemo(); else demoPrinting(); }
export const hasDemo = () => !!get("SELECT 1 x FROM corners WHERE demo=1");
export const isDemoShop = (storeId: number) => !!get("SELECT 1 x FROM stores s JOIN corners c ON c.id=s.corner_id WHERE s.id=? AND c.demo=1", storeId);
