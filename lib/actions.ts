"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomInt } from "node:crypto";
import { all, get, run, tx, checkPass, hashPass } from "./db";
import { CATEGORIES } from "./catalog";
import { RULES } from "./config";
import * as O from "./orders";
import * as M from "./money";
import { alertStore, geocode, otpRequired, payOrdersOnline, paymentSignatureOk, razorpayOn, razorpayOrder, sendOtp } from "./services";
import { saveSettings, upiOk, type Settings } from "./settings";
import { cookieOpts, ensureShopper, myCorner, needStaff, sha, shopper, staff, startSession, type Role } from "./session";
import { importSheet, type Preview } from "./sheet";
import { listReady, readyPic, type Pick as Picked } from "./ready";
import { dropPhoto, savePhoto } from "./photos";
import type { Corner, Order, Result } from "./types";

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const cleanPhone = (v: unknown) => str(v, 20).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
const phoneOk = (p: string) => /^[6-9]\d{9}$/.test(p);

async function guard(fn: () => unknown): Promise<Result> {
  try { await fn(); return { ok: true }; }
  catch (e) { if (e instanceof O.UserError) return { ok: false, error: e.message }; throw e; }
}

/* ---------- location ---------- */
const metres = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371000;
};
export type Found = { state: "live" | "soon"; slug: string; name: string } | { state: "none"; area: string };

export async function findCorner(input: { q?: string; lat?: number; lng?: number }): Promise<Found> {
  const corners = all<Corner>("SELECT * FROM corners");
  const q = str(input.q, 120).toLowerCase().replace(/\s+/g, " ");
  let hit: Corner | undefined;
  let point = Number.isFinite(input.lat) && Number.isFinite(input.lng) ? { lat: input.lat!, lng: input.lng! } : null;
  if (q) {
    hit = corners.find((c) => (JSON.parse(c.pins) as string[]).some((p) => q.includes(p)))
      ?? corners.find((c) => c.aliases.split("|").some((a) => (/^\d+$/.test(a) ? q === a : new RegExp(`\\b${a}\\b`).test(q))));
    if (!hit) point = await geocode(q);
  }
  if (!hit && point) hit = corners.map((c) => ({ c, d: metres(point!, c) })).filter((x) => x.d <= x.c.radius_m).sort((a, b) => a.d - b.d)[0]?.c;
  if (!hit) return { state: "none", area: q || "My current location" };
  if (hit.status === "live") (await cookies()).set("nc_corner", hit.slug, cookieOpts(31536000));
  return { state: hit.status, slug: hit.slug, name: hit.name };
}
export async function joinWaitlist(area: string, phone: string): Promise<Result> {
  const p = cleanPhone(phone), a = str(area, 120);
  if (!phoneOk(p)) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  if (!a) return { ok: false, error: "Please tell us your area." };
  run("INSERT OR IGNORE INTO waitlist(area,phone,created_at) VALUES(?,?,?)", a, p, Date.now());
  return { ok: true };
}

/* ---------- shopping ---------- */
export async function quote(bag: Record<string, number>) {
  const c = await myCorner();
  return O.priceBag(c?.id ?? -1, bag && typeof bag === "object" ? bag : {});
}
export async function requestCode(phone: string): Promise<Result & { known?: boolean }> {
  if (!otpRequired()) return { ok: true, known: true };
  const p = cleanPhone(phone), me = await ensureShopper();
  if (!phoneOk(p)) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  // A number confirmed on this phone before is not asked again.
  if (get("SELECT 1 x FROM phone_codes WHERE customer=? AND phone=? AND verified=1", me, p)) return { ok: true, known: true };
  const key = "otp:" + p, hour = Date.now() - 36e5;
  // Every SMS costs money, so one busy hour can't run up an unlimited bill.
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key LIKE 'otp:%' AND at>?", hour)!.n >= RULES.otpPerHour) return { ok: false, error: "We can't send codes right now. Please try again in an hour." };
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key=? AND at>?", key, hour)!.n >= 4) return { ok: false, error: "Too many codes requested. Try again in an hour." };
  run("INSERT INTO attempts VALUES(?,?)", key, Date.now());
  const code = String(randomInt(100000, 1000000));
  if (!(await sendOtp(p, code))) return { ok: false, error: "We couldn't send the code. Please try again." };
  run("INSERT INTO phone_codes(customer,phone,hash,expires,tries,verified) VALUES(?,?,?,?,0,0) ON CONFLICT(customer) DO UPDATE SET phone=excluded.phone,hash=excluded.hash,expires=excluded.expires,tries=0,verified=0", me, p, sha(code), Date.now() + 6e5);
  return { ok: true };
}
export async function confirmCode(phone: string, code: string): Promise<Result> {
  const me = await ensureShopper(), row = get<{ phone: string; hash: string; expires: number; tries: number }>("SELECT * FROM phone_codes WHERE customer=?", me);
  if (!row || row.phone !== cleanPhone(phone) || row.expires < Date.now() || row.tries >= 5) return { ok: false, error: "That code has expired. Request a new one." };
  if (row.hash !== sha(str(code, 6))) { run("UPDATE phone_codes SET tries=tries+1 WHERE customer=?", me); return { ok: false, error: "That code is not right." }; }
  run("UPDATE phone_codes SET verified=1 WHERE customer=?", me);
  return { ok: true };
}
export async function checkout(f: { bag: Record<string, number>; expected: number; name: string; phone: string; address: string; note: string; pay: string }): Promise<Result> {
  const c = await myCorner();
  if (!c) return { ok: false, error: "Choose your Corner first." };
  const customer = await ensureShopper();
  if (otpRequired() && !get("SELECT 1 x FROM phone_codes WHERE customer=? AND phone=? AND verified=1", customer, cleanPhone(f.phone)))
    return { ok: false, error: "Please confirm your mobile number first." };
  if (get<{ n: number }>("SELECT count(*) n FROM orders WHERE customer=? AND status IN('placed','packing')", customer)!.n >= 5)
    return { ok: false, error: "You already have 5 orders in progress." };
  let code = "";
  const r = await guard(() => { code = O.placeOrder({ customer, cornerId: c.id, bag: f.bag ?? {}, expected: Number(f.expected), name: str(f.name, 80), phone: str(f.phone, 20), address: str(f.address, 301), note: str(f.note), pay: str(f.pay) }); });
  if (!r.ok) return r;
  const phones = all<{ phone: string | null }>("SELECT s.phone FROM order_stores x JOIN stores s ON s.id=x.store_id JOIN orders o ON o.id=x.order_id WHERE o.code=?", code);
  await Promise.all(phones.map((p) => alertStore(p.phone, code)));
  return { ok: true, code };
}
export async function cancelOrder(code: string) {
  const me = await shopper();
  const r = await guard(() => O.cancelByCustomer(str(code, 20), me ?? ""));
  revalidatePath("/orders", "layout"); return r;
}
export async function askStore(storeId: number, body: string): Promise<Result> {
  const text = str(body, 300), me = await ensureShopper(), c = await myCorner();
  if (text.length < 5) return { ok: false, error: "Please write a little more." };
  if (!c || !get("SELECT 1 x FROM stores WHERE id=? AND corner_id=?", Number(storeId), c.id)) return { ok: false, error: "Store not found." };
  if (get<{ n: number }>("SELECT count(*) n FROM questions WHERE customer=? AND created_at>?", me, Date.now() - 36e5)!.n >= 10) return { ok: false, error: "That's a lot of questions. Try again in an hour." };
  run("INSERT INTO questions(store_id,customer,body,created_at) VALUES(?,?,?,?)", Number(storeId), me, text, Date.now());
  revalidatePath("/stores", "layout"); return { ok: true };
}
export async function askSwap(itemId: number, reason: string): Promise<Result> {
  const me = await shopper(), why = str(reason, 200);
  const it = get<{ store_id: number; delivered_at: number }>("SELECT x.store_id,o.delivered_at FROM order_items i JOIN order_stores x ON x.id=i.order_store_id JOIN orders o ON o.id=x.order_id WHERE i.id=? AND i.ok=1 AND o.customer=? AND o.status='delivered'", Number(itemId), me);
  if (!it) return { ok: false, error: "This item can't be swapped." };
  if (Date.now() - it.delivered_at > 864e5) return { ok: false, error: "Easy Swap is open for 24 hours after delivery." };
  if (why.length < 3) return { ok: false, error: "Please tell the store what's wrong." };
  run("INSERT OR IGNORE INTO swaps(order_item_id,store_id,reason,created_at) VALUES(?,?,?,?)", Number(itemId), it.store_id, why, Date.now());
  revalidatePath("/orders", "layout"); return { ok: true };
}
export async function applyForSpot(f: { cornerId: number; area: string; shop: string; owner: string; phone: string; cat: string }): Promise<Result> {
  const shop = str(f.shop, 80), owner = str(f.owner, 60), phone = cleanPhone(f.phone), area = str(f.area, 120);
  if (shop.length < 2 || owner.length < 2) return { ok: false, error: "Please enter your shop name and your name." };
  if (!phoneOk(phone)) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  if (!CATEGORIES.some((c) => c.key === f.cat)) return { ok: false, error: "Please choose what you sell." };
  if (!f.cornerId && !area) return { ok: false, error: "Please tell us where your shop is." };
  if (get("SELECT 1 x FROM applications WHERE phone=? AND status='new'", phone)) return { ok: false, error: "We already have your request. We'll call you soon." };
  run("INSERT INTO applications(corner_id,area,shop,owner,phone,cat,created_at) VALUES(?,?,?,?,?,?,?)", Number(f.cornerId) || null, area, shop, owner, phone, f.cat, Date.now());
  return { ok: true };
}

/* ---------- staff ---------- */
export async function login(_: unknown, fd: FormData): Promise<{ error: string }> {
  const role = str(fd.get("role"), 10) as Role, user = str(fd.get("username"), 40).toLowerCase(), pass = str(fd.get("passcode"), 100);
  const key = "login:" + user, now = Date.now();
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key=? AND at>?", key, now - 9e5)!.n >= 6) return { error: "Too many tries. Wait 15 minutes." };
  const s = get<{ id: number; pass: string }>("SELECT id,pass FROM staff WHERE username=? AND role=? AND off=0", user, role);
  if (!checkPass(pass, s?.pass ?? DUMMY) || !s) { run("INSERT INTO attempts VALUES(?,?)", key, now); return { error: "That username or passcode is not right." }; }
  run("DELETE FROM attempts WHERE key=?", key);
  await startSession(s.id);
  redirect("/" + role);
}
const DUMMY = hashPass("no such account");
export async function logout() {
  const jar = await cookies(), t = jar.get("nc_staff")?.value;
  if (t) run("DELETE FROM sessions WHERE token=?", sha(t));
  jar.delete("nc_staff"); redirect("/login");
}

export async function stepOrder(partId: number, to: "accepted" | "ready" | "rejected") {
  const s = await needStaff("store");
  if (!["accepted", "ready", "rejected"].includes(to)) return { ok: false, error: "Unknown step." } as Result;
  const r = await guard(() => O.storeStep(Number(partId), s.ref_id, to)); revalidatePath("/store"); return r;
}
export async function markUnavailable(itemId: number) {
  const s = await needStaff("store");
  const r = await guard(() => O.itemUnavailable(Number(itemId), s.ref_id)); revalidatePath("/store"); return r;
}
/** A store may edit only itself. Admin may edit any store, to help it join. */
async function shopFor(storeId: number) {
  const me = await staff("store");
  if (me) { if (me.ref_id !== Number(storeId)) throw new O.UserError("You can only change your own store."); return me.ref_id; }
  await needStaff("admin");
  if (!get("SELECT 1 x FROM stores WHERE id=?", Number(storeId))) throw new O.UserError("Store not found.");
  return Number(storeId);
}
const refreshShop = () => { revalidatePath("/store", "layout"); revalidatePath("/admin/stores", "layout"); };

export type Imported = { ok: true; preview: Preview } | { ok: false; error: string };
export async function importProducts(storeId: number, save: boolean, fd: FormData): Promise<Imported> {
  let preview: Preview | null = null;
  const file = fd.get("file");
  const r = await guard(async () => { const id = await shopFor(storeId); if (!(file instanceof File)) throw new O.UserError("Choose a file first."); preview = await importSheet(id, file, save === true); });
  if (!r.ok) return r;
  if (save) refreshShop();
  return { ok: true, preview: preview! };
}
export async function uploadProductPhoto(storeId: number, productId: number, fd: FormData): Promise<Result> {
  const r = await guard(async () => {
    const id = await shopFor(storeId), p = get<{ photo: string | null }>("SELECT photo FROM products WHERE id=? AND store_id=?", Number(productId), id);
    if (!p) throw new O.UserError("Product not found.");
    const name = await savePhoto(fd.get("photo") as File, "product");
    run("UPDATE products SET photo=? WHERE id=?", name, Number(productId)); await dropPhoto(p.photo);
  });
  if (r.ok) refreshShop(); return r;
}
export async function uploadShopPhoto(storeId: number, fd: FormData): Promise<Result> {
  const r = await guard(async () => {
    const id = await shopFor(storeId), old = get<{ photo: string | null }>("SELECT photo FROM stores WHERE id=?", id)!;
    const name = await savePhoto(fd.get("photo") as File, "shop");
    run("UPDATE stores SET photo=? WHERE id=?", name, id); await dropPhoto(old.photo);
  });
  if (r.ok) refreshShop(); return r;
}
export async function saveProduct(storeId: number, f: { id?: number; name?: string; unit?: string; mrp?: number; price: number; in_stock: boolean; sub?: string }): Promise<Result> {
  let id = 0;
  const g = await guard(async () => { id = await shopFor(storeId); });
  if (!g.ok) return g;
  const price = Number(f.price);
  if (!Number.isInteger(price) || price < 1 || price > 100000) return { ok: false, error: "Enter a price in whole rupees." };
  if (f.id) {
    const p = get<{ mrp: number }>("SELECT mrp FROM products WHERE id=? AND store_id=?", Number(f.id), id);
    if (!p) return { ok: false, error: "Product not found." };
    if (price > p.mrp) return { ok: false, error: `Price can't be above the MRP of ₹${p.mrp}.` };
    run("UPDATE products SET price=?,in_stock=? WHERE id=? AND store_id=?", price, f.in_stock ? 1 : 0, Number(f.id), id);
  } else {
    const name = str(f.name, 60), unit = str(f.unit, 30), mrp = Number(f.mrp);
    if (name.length < 2 || !unit) return { ok: false, error: "Enter the product name and size." };
    if (!Number.isInteger(mrp) || mrp < price) return { ok: false, error: "MRP must be the same as or above your price." };
    if (get("SELECT 1 x FROM products WHERE store_id=? AND lower(name)=lower(?) AND lower(unit)=lower(?)", id, name, unit)) return { ok: false, error: "You already have this product in this size." };
    const st = get<{ cat: string; color: string }>("SELECT cat,color FROM stores WHERE id=?", id)!;
    run("INSERT INTO products(store_id,cat,sub,name,unit,mrp,price,art,color,words) VALUES(?,?,?,?,?,?,?,?,?,'')", id, st.cat, str(f.sub, 30) || "More", name, unit, mrp, price, readyPic(name), st.color);
  }
  refreshShop(); return { ok: true };
}
/** Lists ticked items from the ready-made catalogue in a shop. */
export async function listFromCatalogue(storeId: number, picks: Picked[]): Promise<{ ok: true; added: number } | { ok: false; error: string }> {
  let added = 0;
  const r = await guard(async () => { const id = await shopFor(storeId); added = listReady(id, picks); });
  if (!r.ok) return r;
  refreshShop(); return { ok: true, added };
}
export async function setPaused(paused: boolean) {
  const s = await needStaff("store");
  run("UPDATE stores SET paused=? WHERE id=?", paused ? 1 : 0, s.ref_id); revalidatePath("/store");
}
export async function replyQuestion(id: number, reply: string): Promise<Result> {
  const s = await needStaff("store"), text = str(reply, 300);
  if (!text) return { ok: false, error: "Write a reply first." };
  run("UPDATE questions SET reply=? WHERE id=? AND store_id=?", text, Number(id), s.ref_id); revalidatePath("/store/messages"); return { ok: true };
}
export async function closeSwap(id: number) {
  const s = await needStaff("store");
  run("UPDATE swaps SET status='done' WHERE id=? AND store_id=?", Number(id), s.ref_id); revalidatePath("/store/messages");
}
export async function runnerPick(partId: number) {
  const s = await needStaff("runner");
  const r = await guard(() => O.pickUp(Number(partId), s.ref_id)); revalidatePath("/runner"); return r;
}
export async function runnerDeliver(orderId: number, otp: string, how = "", ref = "") {
  const s = await needStaff("runner");
  const r = await guard(() => O.deliver(Number(orderId), s.ref_id, str(otp, 4), str(how, 10), str(ref, 40))); revalidatePath("/runner", "layout"); return r;
}
export async function adminCancel(orderId: number) {
  await needStaff("admin");
  const r = await guard(() => O.cancelByAdmin(Number(orderId))); revalidatePath("/admin"); return r;
}
export async function adminResetCode(orderId: number) {
  await needStaff("admin"); run("UPDATE orders SET otp_tries=0 WHERE id=?", Number(orderId)); revalidatePath("/admin");
}
export async function setApplication(id: number, status: "called" | "approved" | "declined") {
  await needStaff("admin");
  if (["called", "approved", "declined"].includes(status)) run("UPDATE applications SET status=? WHERE id=?", status, Number(id));
  revalidatePath("/admin/growth");
}

/* ---------- opening new shops, Runners and Corners ---------- */
type Opened = { ok: true; username: string; passcode: string } | { ok: false; error: string };
const newPasscode = () => Array.from({ length: 10 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "store";
function freeName(base: string) {
  let u = base, n = 2;
  while (get("SELECT 1 x FROM staff WHERE username=?", u) || get("SELECT 1 x FROM stores WHERE slug=?", u)) u = `${base}-${n++}`;
  return u;
}
export async function openStore(applicationId: number): Promise<Opened> {
  await needStaff("admin");
  const passcode = newPasscode(), pass = hashPass(passcode);
  let username = "";
  const r = await guard(() => tx(() => {
    const a = get<{ corner_id: number | null; shop: string; phone: string; cat: string; status: string }>("SELECT * FROM applications WHERE id=?", Number(applicationId));
    if (!a || a.status === "approved") throw new O.UserError("This request is already closed.");
    if (!a.corner_id) throw new O.UserError("Create a Corner for this area first.");
    const spot = get<{ id: number }>("SELECT id FROM spots WHERE corner_id=? AND cat=? AND store_id IS NULL LIMIT 1", a.corner_id, a.cat);
    if (!spot) throw new O.UserError("No free Spot for this category in that Corner.");
    username = freeName(slugify(a.shop));
    const color = CATEGORIES.find((c) => c.key === a.cat)!.color;
    const id = Number(run("INSERT INTO stores(corner_id,slug,name,cat,tagline,color,phone,paused) VALUES(?,?,?,?,?,?,?,1)", a.corner_id, username, a.shop, a.cat, "New in your Corner", color, a.phone).lastInsertRowid);
    run("UPDATE spots SET store_id=? WHERE id=?", id, spot.id);
    run("INSERT INTO staff(role,ref_id,username,pass) VALUES('store',?,?,?)", id, username, pass);
    run("UPDATE applications SET status='approved' WHERE id=?", Number(applicationId));
  }));
  // No revalidate here: refreshing would remove the row that shows the one-time login.
  return r.ok ? { ok: true, username, passcode } : r;
}
export async function resetPasscode(staffId: number): Promise<Opened> {
  await needStaff("admin");
  const s = get<{ username: string }>("SELECT username FROM staff WHERE id=? AND role<>'admin'", Number(staffId));
  if (!s) return { ok: false, error: "Account not found." };
  const passcode = newPasscode(), pass = hashPass(passcode);
  tx(() => { run("UPDATE staff SET pass=? WHERE id=?", pass, Number(staffId)); run("DELETE FROM sessions WHERE staff_id=?", Number(staffId)); run("DELETE FROM attempts WHERE key=?", "login:" + s.username); });
  return { ok: true, username: s.username, passcode };
}
export async function addRunner(cornerId: number, name: string): Promise<Opened> {
  await needStaff("admin");
  const n = str(name, 60), passcode = newPasscode(), pass = hashPass(passcode);
  if (n.length < 2 || !get("SELECT 1 x FROM corners WHERE id=?", Number(cornerId))) return { ok: false, error: "Enter the Runner's name." };
  const username = freeName("runner-" + slugify(n));
  tx(() => {
    const id = Number(run("INSERT INTO runners(corner_id,name) VALUES(?,?)", Number(cornerId), n).lastInsertRowid);
    run("INSERT INTO staff(role,ref_id,username,pass) VALUES('runner',?,?,?)", id, username, pass);
  });
  revalidatePath("/admin/growth"); return { ok: true, username, passcode };
}
export async function addCorner(f: { name: string; city: string; pin: string; lat: number; lng: number }): Promise<Result> {
  await needStaff("admin");
  const name = str(f.name, 40), city = str(f.city, 40), pin = str(f.pin, 6), lat = Number(f.lat), lng = Number(f.lng);
  if (name.length < 2 || city.length < 2) return { ok: false, error: "Enter the area and city." };
  if (!/^[1-9]\d{5}$/.test(pin)) return { ok: false, error: "Enter a 6-digit pin code." };
  if (!(lat > 6 && lat < 38 && lng > 68 && lng < 98)) return { ok: false, error: "Enter the map point (latitude and longitude) in India." };
  if (all<Corner>("SELECT pins FROM corners").some((c) => c.pins.includes(pin))) return { ok: false, error: "A Corner already covers that pin code." };
  const slug = slugify(name + "-" + city), alias = name.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  if (get("SELECT 1 x FROM corners WHERE slug=?", slug)) return { ok: false, error: "That Corner already exists." };
  tx(() => {
    const id = Number(run("INSERT INTO corners(slug,name,city,pins,aliases,lat,lng,radius_m,status) VALUES(?,?,?,?,?,?,?,1000,'soon')", slug, name + " Corner", city, JSON.stringify([pin]), alias, lat, lng).lastInsertRowid);
    for (const c of [...CATEGORIES.map((c) => c.key), "grocery"]) run("INSERT INTO spots(corner_id,cat) VALUES(?,?)", id, c);
  });
  revalidatePath("/admin/growth"); return { ok: true };
}
export async function setCornerLive(id: number): Promise<Result> {
  await needStaff("admin");
  const c = get<{ s: number; r: number }>("SELECT (SELECT count(*) FROM stores WHERE corner_id=?1) s,(SELECT count(*) FROM runners WHERE corner_id=?1) r", Number(id))!;
  if (!c.s || !c.r) return { ok: false, error: "A Corner needs at least one store and one Runner before it opens." };
  run("UPDATE corners SET status='live' WHERE id=?", Number(id)); revalidatePath("/admin/growth"); return { ok: true };
}

/* ---------- money ---------- */
const money = async (fn: () => unknown): Promise<Result> => { await needStaff("admin"); const r = await guard(fn); revalidatePath("/admin", "layout"); return r; };
export async function paidStore(storeId: number, expected: number, method: string, ref: string) { return money(() => M.payStore(Number(storeId), Number(expected), str(method, 10), str(ref, 60))); }
export async function undoPayout(id: number) { return money(() => M.voidPayout(Number(id))); }
export async function receiveCash(runnerId: number, amount: number) { return money(() => M.takeCash(Number(runnerId), Number(amount))); }
export async function undoHandover(id: number) { return money(() => M.voidHandover(Number(id))); }
export async function recordStoreFee(storeId: number, method: string, ref: string) { return money(() => M.recordFee(Number(storeId), str(method, 10), str(ref, 60))); }
export async function cancelStoreFee(id: number) { return money(() => M.voidFee(Number(id))); }
export async function upiSeen(orderId: number) { return money(() => run("UPDATE orders SET matched_at=? WHERE id=? AND paid_how='upi'", Date.now(), Number(orderId))); }
export async function refundSent(orderId: number) { return money(() => run("UPDATE orders SET refunded_at=? WHERE id=? AND refund_due>0", Date.now(), Number(orderId))); }

export type PayStart = { ok: true; key: string; order: string; paise: number } | { ok: false; error: string };
const payable = async (code: string) => get<Order>("SELECT * FROM orders WHERE code=? AND customer=?", str(code, 20), (await shopper()) ?? "");
/** Opens only once every bag is collected, because that is when the bill stops changing. */
export async function startPay(code: string): Promise<PayStart> {
  const o = await payable(code);
  if (!o || !payOrdersOnline()) return { ok: false, error: "Online payment is not available for this order." };
  if (o.paid_at) return { ok: false, error: "This order is already paid." };
  if (o.status !== "on_the_way") return { ok: false, error: "You can pay once your Runner has every bag." };
  const id = o.rzp_order ?? await razorpayOrder(o.total, o.code);
  if (!id) return { ok: false, error: "We couldn't open online payment. Pay your Runner instead." };
  run("UPDATE orders SET rzp_order=? WHERE id=?", id, o.id);
  return { ok: true, key: process.env.RAZORPAY_KEY_ID!, order: id, paise: o.total * 100 };
}
export async function finishPay(code: string, _order: string, paymentId: string, signature: string): Promise<Result> {
  const o = await payable(code), pid = str(paymentId, 60);
  if (!o?.rzp_order || !razorpayOn() || !paymentSignatureOk(o.rzp_order, pid, str(signature, 200), process.env.RAZORPAY_KEY_SECRET!)) return { ok: false, error: "We couldn't confirm that payment. If money left your account, contact us before paying again." };
  M.markOnline(o.rzp_order, pid, null); revalidatePath("/orders", "layout"); return { ok: true };
}

/** A shop pays its own monthly fee. The receipt is made, and the shop opens, without anyone typing it in. */
export async function startFee(): Promise<PayStart> {
  const s = await needStaff("store");
  if (!razorpayOn()) return { ok: false, error: "Online payment is not available yet." };
  const id = await razorpayOrder(RULES.storeFee, `fee-${s.ref_id}-${Date.now()}`);
  if (!id) return { ok: false, error: "We couldn't open online payment. Please try again." };
  M.openFeeOrder(id, s.ref_id, RULES.storeFee);
  return { ok: true, key: process.env.RAZORPAY_KEY_ID!, order: id, paise: RULES.storeFee * 100 };
}
export async function finishFee(orderId: string, paymentId: string, signature: string): Promise<Result> {
  const s = await needStaff("store"), oid = str(orderId, 60), pid = str(paymentId, 60);
  if (!razorpayOn() || !get("SELECT 1 x FROM fee_orders WHERE rzp_order=? AND store_id=?", oid, s.ref_id) || !paymentSignatureOk(oid, pid, str(signature, 200), process.env.RAZORPAY_KEY_SECRET!)) return { ok: false, error: "We couldn't confirm that payment. If money left your account, contact us before paying again." };
  const r = await guard(() => M.markFeePaid(oid, pid)); revalidatePath("/store", "layout"); return r;
}

/* ---------- settings and logins ---------- */
export async function updateSettings(f: Partial<Settings>): Promise<Result> {
  await needStaff("admin");
  const s: Settings = { payee: str(f.payee, 60), upi: str(f.upi, 100), business: str(f.business, 100), address: str(f.address, 200), phone: cleanPhone(str(f.phone, 20)), email: str(f.email, 100) };
  if (s.upi && !upiOk(s.upi)) return { ok: false, error: "That UPI ID doesn't look right. It should look like name@bank." };
  if (s.upi && s.payee.length < 3) return { ok: false, error: "Enter the name people see when they pay." };
  if (s.phone && !phoneOk(s.phone)) return { ok: false, error: "Enter a valid 10-digit support number." };
  if (s.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email)) return { ok: false, error: "Enter a valid support email." };
  saveSettings(s); revalidatePath("/", "layout"); return { ok: true };
}
export async function setLogin(staffId: number, off: boolean): Promise<Result> {
  await needStaff("admin");
  const s = get<{ role: string; ref_id: number }>("SELECT role,ref_id FROM staff WHERE id=? AND role<>'admin'", Number(staffId));
  if (!s) return { ok: false, error: "Login not found." };
  tx(() => {
    run("UPDATE staff SET off=? WHERE id=?", off ? 1 : 0, Number(staffId));
    if (off) { run("DELETE FROM sessions WHERE staff_id=?", Number(staffId)); if (s.role === "store") run("UPDATE stores SET paused=1 WHERE id=?", s.ref_id); }
  });
  revalidatePath("/admin", "layout"); return { ok: true };
}
export async function changeMyPasscode(now: string, next: string): Promise<Result> {
  const me = await needStaff("admin"), key = "pass:" + me.id;
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key=? AND at>?", key, Date.now() - 9e5)!.n >= 6) return { ok: false, error: "Too many tries. Wait 15 minutes." };
  if (!checkPass(str(now, 100), get<{ pass: string }>("SELECT pass FROM staff WHERE id=?", me.id)!.pass)) { run("INSERT INTO attempts VALUES(?,?)", key, Date.now()); return { ok: false, error: "Your current passcode is not right." }; }
  const p = str(next, 100);
  if (p.length < 12) return { ok: false, error: "Use at least 12 characters." };
  tx(() => { run("UPDATE staff SET pass=? WHERE id=?", hashPass(p), me.id); run("DELETE FROM sessions WHERE staff_id=?", me.id); });
  await startSession(me.id); return { ok: true };
}
