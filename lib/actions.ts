"use server";
import { cookies } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomInt } from "node:crypto";
import { all, get, run, tx, checkPass, hashPass } from "./db";
import { CATEGORIES } from "./catalog";
import { LIVE_SLOT, RULES } from "./config";
import * as O from "./orders";
import * as M from "./money";
import { addLead, addMember, editMember, freshPasscode, newPasscode, note, starterTeam, switchMember, visitLead, type LeadInput, type Login, type MemberInput } from "./staffing";
import { homeOf, type Me, type Perm } from "./team";
import { DEMO_PIN, isDemoShop, makeDemo, removeDemo } from "./demo";
import { forget, joinAccount, phoneOf } from "./account";
import { metres, spot } from "./geo";
import { readHours } from "./hours";
import { approve, createShop, freeName, openCorner, sendBack, sendForApproval, slugify as slugText } from "./shops";
import { pinIn, pinInfo, placeLine } from "./pins";
import { TOKEN, tellProgress, tellRunners, tellShopper, tellStore } from "./push";
import { newTracker, onTrip, saveSpot } from "./track";
import { alertStore, geocode, otpRequired, pinAt, reviewCode, payOrdersOnline, paymentSignatureOk, razorpayOn, razorpayOrder, sendOtp } from "./services";
import { saveSettings, upiOk, type Settings } from "./settings";
import { anyStaff, cookieOpts, device, editsPayTo, editsShop, ensureShopper, member, myCorner, needStaff, needTeam, opensShop, reaches, takesFee, sha, shopper, staff, startSession, type Role } from "./session";
import { importSheet, type Preview } from "./sheet";
import { dropProduct, listReady, putProduct, type Pick as Picked } from "./ready";
import { dropPhoto, savePhoto } from "./photos";
import * as P from "./prints";
import type { Corner, Order, Product, Result } from "./types";

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const cleanPhone = (v: unknown) => str(v, 20).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
const phoneOk = (p: string) => /^[6-9]\d{9}$/.test(p);

async function guard(fn: () => unknown): Promise<Result> {
  try { await fn(); return { ok: true }; }
  catch (e) { if (e instanceof O.UserError) return { ok: false, error: e.message }; throw e; }
}

/* ---------- location ---------- */
/** `area` is a line people recognise, like "Zirakpur, Mohali, Punjab 140603". It is empty when we only have a map point we can't name. */
export type Found = { state: "live" | "soon"; slug: string; name: string } | { state: "none"; area: string } | { state: "bad" };

export async function findCorner(input: { q?: string; place?: string; lat?: number; lng?: number }): Promise<Found> {
  const q = str(input.q, 120).toLowerCase().replace(/\s+/g, " ");
  // The demo opens by its own pin code only. Nobody lands in it by location or area name.
  const demo = q.replace(/\s/g, "") === DEMO_PIN && get<Corner>("SELECT * FROM corners WHERE demo=1 AND status='live'");
  if (demo) { (await cookies()).set("nc_corner", demo.slug, cookieOpts(86400)); return { state: "live", slug: demo.slug, name: demo.name }; }
  const corners = all<Corner>("SELECT * FROM corners WHERE demo=0");
  let hit: Corner | undefined;
  let point = spot(input.lat, input.lng), pin = pinIn(q), line = pin ? placeLine(pin, str(input.place, 120)) : null;
  // "560001" is a complete answer. A made-up pin code should say so, not join the waitlist.
  if (pin && !line && q.replace(/\s/g, "") === pin) return { state: "bad" };
  if (q) {
    hit = corners.find((c) => (JSON.parse(c.pins) as string[]).some((p) => q.includes(p)))
      ?? corners.find((c) => c.aliases.split("|").some((a) => (/^\d+$/.test(a) ? q === a : new RegExp(`\\b${a}\\b`).test(q))));
    if (!hit && !line) point = await geocode(q);
  }
  if (!hit && point) hit = corners.map((c) => ({ c, d: metres(point!, c) })).filter((x) => x.d <= x.c.radius_m).sort((a, b) => a.d - b.d)[0]?.c;
  if (!hit) {
    if (!line && point) { pin = await pinAt(point.lat, point.lng); line = pin ? placeLine(pin) : null; }
    return { state: "none", area: line ?? str(input.q, 120) };
  }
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
  return O.priceBag(c?.id ?? -1, bag && typeof bag === "object" ? bag : {}, await shopper());
}
/** Saves how a file should be printed and by whom. The answer is the line for the Bag. */
export async function choosePrint(id: number, storeId: number, opts: unknown): Promise<{ ok: true; line: Product } | { ok: false; error: string }> {
  const c = await myCorner(), me = await shopper();
  if (!c || !me) return { ok: false, error: "This file is no longer here. Please send it again." };
  let line: Product | undefined;
  const r = await guard(() => { line = P.setPrint(Number(id), me, c.id, Number(storeId), opts); });
  return r.ok ? { ok: true, line: line! } : r;
}
/** Taking a print out of the Bag deletes its file at once. */
export async function forgetPrint(id: number): Promise<void> { const me = await shopper(); if (me) P.dropPrint(Number(id), me); }
export async function requestCode(phone: string, signIn = false): Promise<Result & { known?: boolean }> {
  if (!otpRequired()) return { ok: true, known: true };
  const p = cleanPhone(phone), me = await ensureShopper();
  if (!phoneOk(p)) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  // A number confirmed on this phone before is not asked again.
  if (!signIn && (phoneOf(me) === p || get("SELECT 1 x FROM phone_codes WHERE customer=? AND phone=? AND verified=1", me, p))) return { ok: true, known: true };
  const fixed = reviewCode(p), key = "otp:" + p, hour = Date.now() - 36e5;
  // Every SMS costs money, so one busy hour can't run up an unlimited bill.
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key LIKE 'otp:%' AND at>?", hour)!.n >= RULES.otpPerHour) return { ok: false, error: "We can't send codes right now. Please try again in an hour." };
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key=? AND at>?", key, hour)!.n >= 4) return { ok: false, error: "Too many codes requested. Try again in an hour." };
  run("INSERT INTO attempts VALUES(?,?)", key, Date.now());
  const code = fixed ?? String(randomInt(100000, 1000000));
  if (!(await sendOtp(p, code))) return { ok: false, error: "We couldn't send the code. Please try again." };
  run("INSERT INTO phone_codes(customer,phone,hash,expires,tries,verified) VALUES(?,?,?,?,0,0) ON CONFLICT(customer) DO UPDATE SET phone=excluded.phone,hash=excluded.hash,expires=excluded.expires,tries=0,verified=0", me, p, sha(code), Date.now() + 6e5);
  return { ok: true };
}
/** `signIn` is the sign-in form on the account page. At checkout the same step also opens an account the first time. */
export async function confirmCode(phone: string, code: string, signIn = false): Promise<Result> {
  const me = await ensureShopper(), row = get<{ phone: string; hash: string; expires: number; tries: number }>("SELECT * FROM phone_codes WHERE customer=?", me);
  if (!row || row.phone !== cleanPhone(phone) || row.expires < Date.now() || row.tries >= 5) return { ok: false, error: "That code has expired. Request a new one." };
  if (row.hash !== sha(str(code, 6))) { run("UPDATE phone_codes SET tries=tries+1 WHERE customer=?", me); return { ok: false, error: "That code is not right." }; }
  const who = joinAccount((await device())!, me, row.phone, signIn === true);
  if (who === me) run("UPDATE phone_codes SET verified=1 WHERE customer=?", me);
  else run("DELETE FROM phone_codes WHERE customer=?", me);
  if (signIn) revalidatePath("/", "layout");
  return { ok: true };
}
export async function checkout(f: { bag: Record<string, number>; expected: number; name: string; phone: string; address: string; note: string; pay: string; lat?: number; lng?: number; slot?: string }): Promise<Result> {
  const c = await myCorner();
  if (!c) return { ok: false, error: "Choose your Corner first." };
  const customer = await ensureShopper();
  if (!c.demo && otpRequired() && phoneOf(customer) !== cleanPhone(f.phone) && !get("SELECT 1 x FROM phone_codes WHERE customer=? AND phone=? AND verified=1", customer, cleanPhone(f.phone)))
    return { ok: false, error: "Please confirm your mobile number first." };
  if (get<{ n: number }>("SELECT count(*) n FROM orders WHERE customer=? AND status IN('placed','packing')", customer)!.n >= 5)
    return { ok: false, error: "You already have 5 orders in progress." };
  let code = "";
  const r = await guard(() => { code = O.placeOrder({ customer, cornerId: c.id, bag: f.bag ?? {}, expected: Number(f.expected), name: str(f.name, 80), phone: str(f.phone, 20), address: str(f.address, 301), note: str(f.note), pay: str(f.pay), lat: c.demo ? undefined : f.lat, lng: c.demo ? undefined : f.lng, slot: typeof f.slot === "string" ? f.slot : undefined }); });
  if (!r.ok) return r;
  const shops = all<{ id: number; phone: string | null; oid: number; n: number; slot: string }>("SELECT s.id,s.phone,o.slot,o.id oid,(SELECT sum(qty) FROM order_items WHERE order_store_id=x.id) n FROM order_stores x JOIN stores s ON s.id=x.store_id JOIN orders o ON o.id=x.order_id WHERE o.code=?", code);
  // Alerts go out after the shopper already has their order page.
  after(() => Promise.all([...shops.flatMap((s) => [c.demo ? null : alertStore(s.phone, code), tellStore(s.id, { title: "New order " + code, body: `${s.n} item${s.n === 1 ? "" : "s"}. ${s.slot === LIVE_SLOT ? "Accept it within 2 minutes." : "For " + s.slot + "."}`, url: "/store", loud: true })]),
    tellRunners(shops[0].oid, { title: "New order " + code, body: `${shops.length} store${shops.length === 1 ? "" : "s"} to collect from${shops[0].slot === LIVE_SLOT ? "" : ", " + shops[0].slot}.`, url: "/runner" })]));
  return { ok: true, code };
}
export async function cancelOrder(code: string) {
  const me = await shopper();
  const r = await guard(() => O.cancelByCustomer(str(code, 20), me ?? ""));
  if (r.ok) { after(P.sweepPrints); const l = all<{ store_id: number }>("SELECT x.store_id FROM order_stores x JOIN orders o ON o.id=x.order_id WHERE o.code=?", str(code, 20)); after(() => Promise.all(l.map((s) => tellStore(s.store_id, { title: `Order ${str(code, 20)} cancelled`, body: "The shopper cancelled it. Don't pack it.", url: "/store" })))); }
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

/** A shopkeeper opens their own account and lands on the setup steps. The request to be listed comes last. */
export async function openMyShop(f: { cornerId: number; shop: string; owner: string; phone: string; cat: string; passcode: string }): Promise<Result> {
  const shop = str(f.shop, 80), owner = str(f.owner, 60), phone = cleanPhone(f.phone), passcode = typeof f.passcode === "string" ? f.passcode.trim().slice(0, 100) : "", hour = Date.now() - 36e5;
  if (shop.length < 2 || owner.length < 2) return { ok: false, error: "Please enter your shop name and your name." };
  if (!phoneOk(phone)) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  if (!CATEGORIES.some((c) => c.key === f.cat)) return { ok: false, error: "Please choose what you sell." };
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key='signup' AND at>?", hour)!.n >= RULES.signupsPerHour) return { ok: false, error: "Many shops are joining right now. Please try again in an hour." };
  if (get("SELECT 1 x FROM corners WHERE id=? AND demo=1", Number(f.cornerId)) && !(await myCorner())?.demo) return { ok: false, error: "Please choose where your shop is." };
  let login = 0;
  const r = await guard(() => { login = createShop({ cornerId: Number(f.cornerId), shop, owner, phone, cat: f.cat, passcode }); });
  if (!r.ok) return r;
  run("INSERT INTO attempts VALUES('signup',?)", Date.now());
  await startSession(login); revalidatePath("/admin", "layout"); return { ok: true };
}

/* ---------- staff ---------- */
export async function login(_: unknown, fd: FormData): Promise<{ error: string }> {
  const role = str(fd.get("role"), 10) as Role, typed = str(fd.get("username"), 40).toLowerCase(), user = phoneOk(cleanPhone(typed)) ? cleanPhone(typed) : typed, pass = str(fd.get("passcode"), 100);
  const key = "login:" + user, now = Date.now();
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key=? AND at>?", key, now - 9e5)!.n >= 6) return { error: "Too many tries. Wait 15 minutes." };
  const s = get<{ id: number; pass: string }>("SELECT id,pass FROM staff WHERE username=? AND role=? AND off=0", user, role);
  if (!checkPass(pass, s?.pass ?? DUMMY) || !s) { run("INSERT INTO attempts VALUES(?,?)", key, now); return { error: "That username or passcode is not right." }; }
  run("DELETE FROM attempts WHERE key=?", key);
  await startSession(s.id); run("UPDATE staff SET seen_at=? WHERE id=?", now, s.id);
  const team = role === "admin" ? get<{ id: number; name: string | null }>("SELECT id,name FROM staff WHERE id=?", s.id) : null;
  if (team) note({ id: team.id, name: team.name ?? "Owner" }, "Signed in");
  redirect("/" + role);
}
const DUMMY = hashPass("no such account");
export async function logout() {
  const jar = await cookies(), t = jar.get("nc_staff")?.value;
  if (t) { run("DELETE FROM devices WHERE session=?", sha(t)); run("DELETE FROM trackers WHERE runner_id IN(SELECT s.ref_id FROM sessions x JOIN staff s ON s.id=x.staff_id WHERE x.token=? AND s.role='runner')", sha(t)); run("DELETE FROM sessions WHERE token=?", sha(t)); }
  jar.delete("nc_staff"); redirect("/login");
}

/** Runs one step on an order, then tells the shopper if that moved it forward. */
async function moved(orderId: number | undefined, fn: () => unknown): Promise<Result> {
  const at = () => get<{ status: string }>("SELECT status FROM orders WHERE id=?", orderId ?? 0)?.status, was = at(), r = await guard(fn);
  if (r.ok && orderId && at() !== was) after(() => tellProgress(orderId));
  return r;
}
const orderOfPart = (id: number) => get<{ order_id: number }>("SELECT order_id FROM order_stores WHERE id=?", id)?.order_id;


export async function stepOrder(partId: number, to: "accepted" | "ready" | "rejected") {
  const s = await needStaff("store");
  if (!["accepted", "ready", "rejected"].includes(to)) return { ok: false, error: "Unknown step." } as Result;
  const oid = orderOfPart(Number(partId)), r = await moved(oid, () => O.storeStep(Number(partId), s.ref_id, to));
  if (r.ok && to === "ready" && oid) { const n = get<{ name: string; code: string }>("SELECT s.name,o.code FROM stores s,orders o WHERE s.id=? AND o.id=?", s.ref_id, oid)!; after(() => tellRunners(oid, { title: "Bag ready at " + n.name, body: `Order ${n.code} is packed.`, url: "/runner", loud: true })); }
  if (r.ok && to === "rejected") after(P.sweepPrints);
  revalidatePath("/store"); return r;
}
export async function markUnavailable(itemId: number) {
  const s = await needStaff("store");
  const r = await moved(get<{ order_id: number }>("SELECT x.order_id FROM order_items i JOIN order_stores x ON x.id=i.order_store_id WHERE i.id=?", Number(itemId))?.order_id, () => O.itemUnavailable(Number(itemId), s.ref_id)); if (r.ok) after(P.sweepPrints); revalidatePath("/store"); return r;
}
type ShopRow = { corner_id: number; created_by: number | null; listed: number };
/** A store may edit only itself. A team member may edit the shops their permissions cover. */
async function shopFor(storeId: number, may: (me: Me, s: ShopRow) => boolean = editsShop) {
  const me = await staff("store");
  if (me) { if (me.ref_id !== Number(storeId)) throw new O.UserError("You can only change your own store."); return me.ref_id; }
  const team = await needTeam(), s = get<ShopRow>("SELECT corner_id,created_by,listed FROM stores WHERE id=?", Number(storeId));
  if (!s) throw new O.UserError("Store not found.");
  if (!may(team, s)) throw new O.UserError("Your login can't change this. Ask the owner.");
  return Number(storeId);
}
/** After a change to a shop: show it everywhere, and if a team member made it, write it down. */
async function refreshShop(storeId?: number, what?: string) {
  revalidatePath("/store", "layout"); revalidatePath("/admin", "layout");
  const me = storeId && what ? await member() : null;
  if (me) note(me, what!, { store: Number(storeId) });
}

/** What a team action is about: its Corner decides who may do it, its name goes in the history. */
const ABOUT = {
  store: "SELECT corner_id c,id s,name n FROM stores WHERE id=?",
  order: "SELECT corner_id c,NULL s,code n FROM orders WHERE id=?",
  runner: "SELECT corner_id c,NULL s,name n FROM runners WHERE id=?",
  corner: "SELECT id c,NULL s,name n FROM corners WHERE id=?",
  fee: "SELECT s.corner_id c,s.id s,'₹'||f.amount||' from '||s.name n FROM store_fees f JOIN stores s ON s.id=f.store_id WHERE f.id=?",
  payout: "SELECT s.corner_id c,s.id s,'₹'||p.amount||' to '||s.name n FROM payouts p JOIN stores s ON s.id=p.store_id WHERE p.id=?",
  handover: "SELECT r.corner_id c,NULL s,'₹'||h.amount||' from '||r.name n FROM handovers h JOIN runners r ON r.id=h.runner_id WHERE h.id=?",
  login: "SELECT COALESCE(s.corner_id,r.corner_id) c,s.id s,COALESCE(s.name,r.name) n FROM staff f LEFT JOIN stores s ON f.role='store' AND s.id=f.ref_id LEFT JOIN runners r ON f.role='runner' AND r.id=f.ref_id WHERE f.role<>'admin' AND f.id=?",
} as const;
/** Every team action goes through here: permission first, then Corner, then the work, then the history line. "{}" becomes the name. */
async function teamDo(perm: Perm, on: [keyof typeof ABOUT, number], what: string, fn: (me: Me) => unknown): Promise<Result> {
  const me = await needTeam(perm), t = get<{ c: number | null; s: number | null; n: string }>(ABOUT[on[0]], Number(on[1]) || 0);
  if (!t || !reaches(me, t.c)) return { ok: false, error: "Not found, or not in your Corners." };
  const r = await guard(() => fn(me));
  if (r.ok) note(me, what.replace("{}", t.n ?? ""), { corner: t.c, store: t.s });
  revalidatePath("/admin", "layout"); return r;
}

export type Imported = { ok: true; preview: Preview } | { ok: false; error: string };
export async function importProducts(storeId: number, save: boolean, fd: FormData): Promise<Imported> {
  let preview: Preview | null = null;
  const file = fd.get("file");
  const r = await guard(async () => { const id = await shopFor(storeId); if (!(file instanceof File)) throw new O.UserError("Choose a file first."); preview = await importSheet(id, file, save === true); });
  if (!r.ok) return r;
  if (save) await refreshShop(storeId, "Added products from a sheet");
  return { ok: true, preview: preview! };
}
export async function uploadProductPhoto(storeId: number, productId: number, fd: FormData): Promise<Result> {
  const r = await guard(async () => {
    const id = await shopFor(storeId), p = get<{ photo: string | null }>("SELECT photo FROM products WHERE id=? AND store_id=?", Number(productId), id);
    if (!p) throw new O.UserError("Product not found.");
    const name = await savePhoto(fd.get("photo") as File, "product");
    run("UPDATE products SET photo=? WHERE id=?", name, Number(productId)); await dropPhoto(p.photo);
  });
  if (r.ok) await refreshShop(storeId, "Changed a product photo"); return r;
}
export async function uploadShopPhoto(storeId: number, fd: FormData): Promise<Result> {
  const r = await guard(async () => {
    const id = await shopFor(storeId), old = get<{ photo: string | null }>("SELECT photo FROM stores WHERE id=?", id)!;
    const name = await savePhoto(fd.get("photo") as File, "shop");
    run("UPDATE stores SET photo=? WHERE id=?", name, id); await dropPhoto(old.photo);
  });
  if (r.ok) await refreshShop(storeId, "Changed the shop photo"); return r;
}
/** Without `name` only the price and stock change. With it, every detail does. A new product's ID comes back as `code`. */
export async function saveProduct(storeId: number, f: { id?: number; name?: string; unit?: string; mrp?: number; price: number; in_stock: boolean; sub?: string }): Promise<Result> {
  let code = "";
  const r = await guard(async () => { code = String(putProduct(await shopFor(storeId), f)); });
  if (!r.ok) return r;
  await refreshShop(storeId, `${f.id ? "Changed" : "Added"} ${get<{ name: string }>("SELECT name FROM products WHERE id=?", Number(code))?.name ?? "a product"}, ₹${Number(f.price)}`); return { ok: true, code };
}
export async function removeProduct(storeId: number, productId: number): Promise<Result> {
  const r = await guard(async () => dropProduct(await shopFor(storeId), Number(productId)));
  if (r.ok) await refreshShop(storeId, "Removed a product"); return r;
}
/** The shop sets its own hours. Admin may do it while helping the shop join. */
export async function saveHours(storeId: number, f: { opens: string; closes: string; off: number[] }): Promise<Result> {
  const r = await guard(async () => {
    const id = await shopFor(storeId), h = readHours({ opens: str(f.opens, 5), closes: str(f.closes, 5), off: f.off });
    if (typeof h === "string") throw new O.UserError(h);
    run("UPDATE stores SET opens=?,closes=?,off_days=? WHERE id=?", h.opens, h.closes, h.off_days, id);
  });
  if (r.ok) await refreshShop(storeId, "Changed the opening hours"); return r;
}
/** The shop fills in its own details while it sets up. After approval only Admin changes them. */
export async function saveShopDetails(storeId: number, f: { name: string; owner: string; phone: string; address: string }): Promise<Result> {
  const name = str(f.name, 80), owner = str(f.owner, 60), phone = cleanPhone(f.phone), address = str(f.address, 200);
  const r = await guard(async () => {
    const id = await shopFor(storeId), team = await member();
    if (!team?.can("shops") && get<{ listed: number }>("SELECT listed FROM stores WHERE id=?", id)!.listed) throw new O.UserError("Your shop is approved. Ask your Corner Manager to change these.");
    if (name.length < 2 || owner.length < 2) throw new O.UserError("Please enter your shop name and your name.");
    if (!phoneOk(phone) && !(isDemoShop(id) && /^0{6}\d{4}$/.test(phone))) throw new O.UserError("Please enter a valid 10-digit mobile number.");
    if (address.length < 5) throw new O.UserError("Please enter your shop number and street.");
    run("UPDATE stores SET name=?,owner=?,phone=?,address=? WHERE id=?", name, owner, phone, address, id);
  });
  if (r.ok) await refreshShop(storeId, "Changed the shop details"); return r;
}
/** The shop's last step, after it is set up and its first fee is recorded. */
export async function sendRequest(storeId: number): Promise<Result> {
  const r = await guard(async () => sendForApproval(await shopFor(storeId)));
  if (r.ok) { run("UPDATE leads SET status='joined',next_at=NULL WHERE store_id=?", Number(storeId)); await refreshShop(storeId, "Sent the request for approval"); } return r;
}
/** Shoppers see a shop only after Admin approves it here. */
export async function approveShop(storeId: number): Promise<Result> {
  const id = Number(storeId), r = await teamDo("approve", ["store", id], "Approved {}", () => approve(id)), live = !!get("SELECT 1 x FROM stores s JOIN corners c ON c.id=s.corner_id WHERE s.id=? AND c.status='live'", id);
  if (r.ok) { after(() => tellStore(id, { title: "Your shop is approved", body: live ? "Shoppers in your Corner can see it now." : "It opens to shoppers when your Corner opens.", url: "/store" })); await refreshShop(); }
  return r;
}
/** Sends a request back, or hides a shop. Orders already placed finish as usual. */
export async function returnShop(storeId: number, text: string): Promise<Result> {
  const id = Number(storeId), why = str(text, 300), r = await teamDo("approve", ["store", id], `Sent back or hid {}: ${why}`, () => sendBack(id, why));
  if (r.ok) { after(() => tellStore(id, { title: "Your shop needs a change", body: why, url: "/store" })); await refreshShop(); }
  return r;
}
/** The shop sets where its money goes. Admin may do it while helping the shop join. */
export async function savePayTo(storeId: number, f: M.PayToInput): Promise<Result> {
  const r = await guard(async () => M.setPayTo(await shopFor(storeId, editsPayTo), f));
  if (r.ok) await refreshShop(storeId, "Changed where the shop's money goes"); return r;
}
/** Lists ticked items from the ready-made catalogue in a shop. */
export async function listFromCatalogue(storeId: number, picks: Picked[]): Promise<{ ok: true; added: number } | { ok: false; error: string }> {
  let added = 0;
  const r = await guard(async () => { const id = await shopFor(storeId); added = listReady(id, picks); });
  if (!r.ok) return r;
  await refreshShop(storeId, `Listed ${added} products from the catalogue`); return { ok: true, added };
}
/* ---------- printing ---------- */
/** Only Admin decides which shops may print. */
export async function letPrint(storeId: number, on: boolean): Promise<Result> {
  return teamDo("approve", ["store", storeId], on ? "Let {} take print orders" : "Stopped print orders at {}", () => { P.setPrintRight(Number(storeId), on === true); revalidatePath("/store", "layout"); });
}
export async function savePrintPrices(storeId: number, rates: unknown): Promise<Result> {
  const r = await guard(async () => P.savePrintRates(await shopFor(storeId), rates));
  if (r.ok) await refreshShop(storeId, "Changed the printing prices"); return r;
}
export async function holdPrinting(storeId: number, off: boolean): Promise<Result> {
  const r = await guard(async () => P.pausePrinting(await shopFor(storeId), off === true));
  if (r.ok) await refreshShop(storeId, off ? "Paused printing" : "Started printing again"); return r;
}

export async function setPaused(paused: boolean) {
  const s = await needStaff("store");
  run("UPDATE stores SET paused=? WHERE id=?", paused ? 1 : 0, s.ref_id); revalidatePath("/store");
}
export async function replyQuestion(id: number, reply: string): Promise<Result> {
  const s = await needStaff("store"), text = str(reply, 300);
  if (!text) return { ok: false, error: "Write a reply first." };
  run("UPDATE questions SET reply=? WHERE id=? AND store_id=?", text, Number(id), s.ref_id);
  const q = get<{ customer: string; name: string; slug: string }>("SELECT q.customer,t.name,t.slug FROM questions q JOIN stores t ON t.id=q.store_id WHERE q.id=? AND q.store_id=?", Number(id), s.ref_id);
  if (q) after(() => tellShopper(q.customer, { title: q.name + " replied", body: "Tap to read the answer.", url: "/stores/" + q.slug }));
  revalidatePath("/store/messages"); return { ok: true };
}
export async function closeSwap(id: number) {
  const s = await needStaff("store");
  run("UPDATE swaps SET status='done' WHERE id=? AND store_id=?", Number(id), s.ref_id); revalidatePath("/store/messages");
}
export async function runnerPick(partId: number) {
  const s = await needStaff("runner");
  const r = await moved(orderOfPart(Number(partId)), () => O.pickUp(Number(partId), s.ref_id)); revalidatePath("/runner"); return r;
}
export async function runnerDeliver(orderId: number, otp: string, how = "", ref = "") {
  const s = await needStaff("runner");
  const r = await moved(Number(orderId), () => O.deliver(Number(orderId), s.ref_id, str(otp, 4), str(how, 10), str(ref, 40)));
  if (r.ok && !onTrip(s.ref_id)) run("DELETE FROM runner_spots WHERE runner_id=?", s.ref_id);
  revalidatePath("/runner", "layout"); return r;
}
export async function adminCancel(orderId: number) {
  const r = await teamDo("orders", ["order", orderId], "Cancelled order {}", () => O.cancelByAdmin(Number(orderId)));
  if (r.ok) { after(P.sweepPrints); after(() => tellProgress(Number(orderId))); }
  return r;
}
export async function adminResetCode(orderId: number) {
  return teamDo("orders", ["order", orderId], "Unlocked the delivery code of {}", () => run("UPDATE orders SET otp_tries=0 WHERE id=?", Number(orderId)));
}
export async function setApplication(id: number, status: "called" | "approved" | "declined") {
  await needTeam("corners");
  if (["called", "approved", "declined"].includes(status)) run("UPDATE applications SET status=? WHERE id=?", status, Number(id));
  revalidatePath("/admin/growth");
}

/* ---------- opening new shops, Runners and Corners ---------- */
type Opened = { ok: true; username: string; passcode: string } | { ok: false; error: string };
export async function resetPasscode(staffId: number): Promise<Opened> {
  const me = await needTeam(), s = get<{ username: string; role: string; ref_id: number }>("SELECT username,role,ref_id FROM staff WHERE id=? AND role<>'admin'", Number(staffId));
  const at = s && get<ShopRow>(s.role === "store" ? "SELECT corner_id,created_by,listed FROM stores WHERE id=?" : "SELECT corner_id,NULL created_by,1 listed FROM runners WHERE id=?", s.ref_id);
  // The person who set a shop up may give it a new passcode too, in case the shopkeeper loses it.
  if (!s || !at || !reaches(me, at.corner_id) || !(me.can("logins") || (me.can("onboard") && at.created_by === me.id))) return { ok: false, error: "Account not found, or not in your Corners." };
  const passcode = newPasscode(), pass = hashPass(passcode);
  tx(() => { run("UPDATE staff SET pass=? WHERE id=?", pass, Number(staffId)); run("DELETE FROM sessions WHERE staff_id=?", Number(staffId)); run("DELETE FROM devices WHERE staff_id=?", Number(staffId)); run("DELETE FROM attempts WHERE key=?", "login:" + s.username); });
  note(me, `Gave ${s.username} a new passcode`, { corner: at.corner_id, store: s.role === "store" ? s.ref_id : null });
  return { ok: true, username: s.username, passcode };
}
export async function addRunner(cornerId: number, name: string): Promise<Opened> {
  const me = await needTeam("corners"), n = str(name, 60), passcode = newPasscode(), pass = hashPass(passcode);
  if (n.length < 2 || !reaches(me, Number(cornerId)) || !get("SELECT 1 x FROM corners WHERE id=?", Number(cornerId))) return { ok: false, error: "Enter the Runner's name." };
  const username = freeName("runner-" + n);
  tx(() => {
    const id = Number(run("INSERT INTO runners(corner_id,name) VALUES(?,?)", Number(cornerId), n).lastInsertRowid);
    run("INSERT INTO staff(role,ref_id,username,pass) VALUES('runner',?,?,?)", id, username, pass);
  });
  note(me, `Added Runner ${n}`, { corner: Number(cornerId) }); revalidatePath("/admin", "layout"); return { ok: true, username, passcode };
}
export async function addCorner(f: { name: string; city: string; pin: string; lat: number; lng: number }): Promise<Result> {
  const me = await needTeam("corners");
  if (me.corners) return { ok: false, error: "Only someone who works in every Corner can plan a new one." };
  const name = str(f.name, 40), city = str(f.city, 40), pin = str(f.pin, 6), lat = Number(f.lat), lng = Number(f.lng);
  if (name.length < 2 || city.length < 2) return { ok: false, error: "Enter the area and city." };
  if (!/^[1-9]\d{5}$/.test(pin)) return { ok: false, error: "Enter a 6-digit pin code." };
  if (!pinInfo(pin)) return { ok: false, error: "We can't find that pin code. Please check it." };
  if (!spot(lat, lng)) return { ok: false, error: "Set the centre point first." };
  if (all<Corner>("SELECT pins FROM corners").some((c) => c.pins.includes(pin))) return { ok: false, error: "A Corner already covers that pin code." };
  const slug = slugText(name + "-" + city), alias = name.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  if (get("SELECT 1 x FROM corners WHERE slug=?", slug)) return { ok: false, error: "That Corner already exists." };
  tx(() => {
    run("INSERT INTO corners(slug,name,city,pins,aliases,lat,lng,radius_m,status) VALUES(?,?,?,?,?,?,?,1000,'soon')", slug, name + " Corner", city, JSON.stringify([pin]), alias, lat, lng);
  });
  note(me, `Planned ${name} Corner`); revalidatePath("/admin", "layout"); return { ok: true };
}
export async function setCornerLive(id: number): Promise<Result> {
  const r = await teamDo("corners", ["corner", id], "Opened {} to shoppers", () => openCorner(Number(id)));
  if (r.ok) revalidatePath("/store", "layout"); return r;
}

/* ---------- map points, phones and accounts ---------- */
const TOO_FAR = 25000;
export async function setStoreSpot(storeId: number, lat: number, lng: number): Promise<Result> {
  const r = await guard(async () => {
    const id = await shopFor(storeId), p = spot(lat, lng), c = get<Corner>("SELECT c.* FROM corners c JOIN stores s ON s.corner_id=c.id WHERE s.id=?", id)!;
    if (!p) throw new O.UserError("That point is not in India.");
    if (metres(p, c) > TOO_FAR) throw new O.UserError(`That point is far from ${c.name}. Stand in your shop and try again.`);
    run("UPDATE stores SET lat=?,lng=? WHERE id=?", p.lat, p.lng, id);
  });
  if (r.ok) await refreshShop(storeId, "Set the shop's location"); return r;
}
export async function setCornerSpot(id: number, lat: number, lng: number, radius: number): Promise<Result> {
  const p = spot(lat, lng), m = Math.round(Number(radius));
  if (!p) return { ok: false, error: "That point is not in India." };
  if (!(m >= 300 && m <= 5000)) return { ok: false, error: "Choose a size between 300 m and 5 km." };
  return teamDo("corners", ["corner", id], "Changed the centre or size of {}", () => run("UPDATE corners SET lat=?,lng=?,radius_m=? WHERE id=?", p.lat, p.lng, m, Number(id)));
}
/** From the Runner's open page. Says whether to keep sending. */
export async function runnerHere(lat: number, lng: number): Promise<boolean> { const s = await staff("runner"); return !!s && saveSpot(s.ref_id, lat, lng); }
export async function trackerPass(): Promise<string | null> { const s = await staff("runner"); return s && onTrip(s.ref_id) ? newTracker(s.ref_id) : null; }
/** An app gives us its alert address. The partner app is tied to the staff login, the shopper app to the shopper. */
export async function saveDevice(token: string, app: string): Promise<void> {
  if (!TOKEN.test(str(token, 100))) return;
  const jar = await cookies(), s = app === "partner" ? (await staff("store")) ?? (await staff("runner")) : null;
  if (app === "partner" ? !s : app !== "shopper") return;
  run("INSERT INTO devices VALUES(?,?,?,?,?,?) ON CONFLICT(token) DO UPDATE SET app=excluded.app,customer=excluded.customer,staff_id=excluded.staff_id,session=excluded.session,seen=excluded.seen", token, app, s ? null : await ensureShopper(), s?.id ?? null, s ? sha(jar.get("nc_staff")!.value) : null, Date.now());
}
export async function signOutShopper(token?: string) {
  if (token) run("DELETE FROM devices WHERE token=? AND customer=?", str(token, 100), (await shopper()) ?? "");
  (await cookies()).delete("nc_shopper"); revalidatePath("/", "layout");
}
export async function deleteMe(): Promise<Result> {
  const me = await shopper();
  if (!me) return { ok: true };
  const r = await guard(() => forget(me));
  if (r.ok) { (await cookies()).delete("nc_shopper"); revalidatePath("/", "layout"); }
  return r;
}

/* ---------- money ---------- */
const office = (me: Me) => ({ id: me.id, office: me.can("money") });
export async function paidStore(storeId: number, expected: number, method: string, ref: string) {
  const r = await teamDo("money", ["store", storeId], `Paid ₹${Number(expected)} to {}`, () => M.payStore(Number(storeId), Number(expected), str(method, 10), str(ref, 60)));
  if (r.ok) { revalidatePath("/store/earnings"); after(() => tellStore(Number(storeId), { title: "Payment sent", body: `₹${Number(expected).toLocaleString("en-IN")} for your delivered orders.`, url: "/store/earnings" })); }
  return r;
}
export async function undoPayout(id: number) { return teamDo("undo", ["payout", id], "Undid the payment of {}", () => M.voidPayout(Number(id))); }
export async function receiveCash(runnerId: number, amount: number) { return teamDo("money", ["runner", runnerId], `Took ₹${Number(amount)} cash from {}`, () => M.takeCash(Number(runnerId), Number(amount))); }
export async function undoHandover(id: number) { return teamDo("undo", ["handover", id], "Undid cash of {}", () => M.voidHandover(Number(id))); }
export async function recordStoreFee(storeId: number, method: string, ref: string) {
  const me = await needTeam("fees", "onboard"), s = get<ShopRow>("SELECT corner_id,created_by,listed FROM stores WHERE id=?", Number(storeId));
  if (!s || !takesFee(me, s)) return { ok: false, error: "Your login can't record this shop's fee." } as Result;
  const r = await guard(() => M.recordFee(Number(storeId), str(method, 10), str(ref, 60), Date.now(), office(me)));
  if (r.ok) await refreshShop(storeId, `Recorded ₹${RULES.storeFee} shop fee, ${str(method, 10)}`);
  return r;
}
export async function cancelStoreFee(id: number) { return teamDo("undo", ["fee", id], "Cancelled the receipt of {}", () => M.voidFee(Number(id))); }
export async function upiSeen(orderId: number) { return teamDo("money", ["order", orderId], "Checked the UPI payment of {}", () => run("UPDATE orders SET matched_at=? WHERE id=? AND paid_how='upi'", Date.now(), Number(orderId))); }
export async function refundSent(orderId: number) { return teamDo("money", ["order", orderId], "Refunded order {}", () => run("UPDATE orders SET refunded_at=? WHERE id=? AND refund_due>0", Date.now(), Number(orderId))); }

export type PayStart = { ok: true; key: string; order: string; paise: number } | { ok: false; error: string };
const payable = async (code: string) => get<Order>("SELECT * FROM orders WHERE code=? AND customer=?", str(code, 20), (await shopper()) ?? "");
/** Opens only once every bag is collected, because that is when the bill stops changing. */
export async function startPay(code: string): Promise<PayStart> {
  const o = await payable(code);
  if (!o || !payOrdersOnline() || get("SELECT 1 x FROM corners WHERE id=? AND demo=1", o.corner_id)) return { ok: false, error: "Online payment is not available for this order." };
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
  if (!razorpayOn() || isDemoShop(s.ref_id)) return { ok: false, error: "Online payment is not available for this shop." };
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

/* ---------- the demo Corner ---------- */
export async function showDemo(on: boolean): Promise<Result> {
  await needStaff("admin");
  (await cookies()).set("nc_demo", on ? "1" : "", cookieOpts(on ? 43200 : 0)); revalidatePath("/admin", "layout"); return { ok: true };
}
/** Makes the demo, or puts it back as it was. Only demo shops, orders and payments are removed. */
export async function resetDemo(): Promise<Result> {
  await needStaff("admin");
  const r = await guard(() => makeDemo()); if (r.ok) await showDemo(true); return r;
}
export async function endDemo(): Promise<Result> { await needStaff("admin"); removeDemo(); return showDemo(false); }

/* ---------- settings and logins ---------- */
export async function updateSettings(f: Partial<Settings>): Promise<Result> {
  await needStaff("admin");
  const s: Settings = { payee: str(f.payee, 60), upi: str(f.upi, 100), business: str(f.business, 100), address: str(f.address, 200), phone: cleanPhone(str(f.phone, 20)), email: str(f.email, 100) };
  if (s.upi && !upiOk(s.upi)) return { ok: false, error: "That UPI ID doesn't look right. It should look like name@bank." };
  if (s.upi && s.payee.length < 3) return { ok: false, error: "Enter the name people see when they pay." };
  if (s.phone && !phoneOk(s.phone)) return { ok: false, error: "Enter a valid 10-digit support number." };
  if (s.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email)) return { ok: false, error: "Enter a valid support email." };
  saveSettings(s); note((await member())!, "Changed the business details"); revalidatePath("/", "layout"); return { ok: true };
}
export async function setLogin(staffId: number, off: boolean): Promise<Result> {
  const s = get<{ role: string; ref_id: number }>("SELECT role,ref_id FROM staff WHERE id=? AND role<>'admin'", Number(staffId));
  if (!s) return { ok: false, error: "Login not found." };
  return teamDo("logins", ["login", staffId], `Switched ${off ? "off" : "on"} the login of {}`, () => tx(() => {
    run("UPDATE staff SET off=? WHERE id=?", off ? 1 : 0, Number(staffId));
    if (off) { run("DELETE FROM sessions WHERE staff_id=?", Number(staffId)); run("DELETE FROM devices WHERE staff_id=?", Number(staffId)); if (s.role === "store") run("UPDATE stores SET paused=1 WHERE id=?", s.ref_id); }
  }));
}
export async function changeMyPasscode(now: string, next: string): Promise<Result> {
  const me = await anyStaff(); if (!me) redirect("/login");
  const key = "pass:" + me.id, least = me.role !== "admin" ? 8 : me.job ? 10 : 12;
  if (get<{ n: number }>("SELECT count(*) n FROM attempts WHERE key=? AND at>?", key, Date.now() - 9e5)!.n >= 6) return { ok: false, error: "Too many tries. Wait 15 minutes." };
  if (!checkPass(str(now, 100), get<{ pass: string }>("SELECT pass FROM staff WHERE id=?", me.id)!.pass)) { run("INSERT INTO attempts VALUES(?,?)", key, Date.now()); return { ok: false, error: "Your current passcode is not right." }; }
  const p = str(next, 100);
  if (p.length < least) return { ok: false, error: `Use at least ${least} characters.` };
  if (p === str(now, 100) || p.toLowerCase().includes(me.username)) return { ok: false, error: "Choose a new passcode that doesn't contain your username." };
  tx(() => { run("UPDATE staff SET pass=?,must_change=0 WHERE id=?", hashPass(p), me.id); run("DELETE FROM sessions WHERE staff_id=?", me.id); });
  await startSession(me.id); return { ok: true };
}

/* ---------- the team ---------- */
type Made = { ok: true; logins: Login[] } | { ok: false; error: string };
async function ownerMakes(what: (l: Login[]) => string, fn: () => Login[]): Promise<Made> {
  await needStaff("admin"); let logins: Login[] = [];
  const r = await guard(() => { logins = fn(); });
  if (!r.ok) return r;
  note((await member())!, what(logins)); revalidatePath("/admin", "layout"); return { ok: true, logins };
}
/** Passcodes come back once, for the download. Only their hashes are kept. */
export async function makeStarterTeam() { return ownerMakes((l) => `Made ${l.length} team logins`, starterTeam); }
export async function makeMember(f: MemberInput) { return ownerMakes(([l]) => `Made a login for ${l.name}, ${l.job}`, () => [addMember(f)]); }
export async function newMemberPasscode(id: number) { return ownerMakes(([l]) => `Gave ${l.name} a new passcode`, () => [freshPasscode(Number(id))]); }
export async function saveMember(id: number, f: MemberInput): Promise<Result> { return ownerMakes(() => `Changed what ${str(f?.name, 60)} can do`, () => { editMember(Number(id), f); return []; }).then((r) => (r.ok ? { ok: true } : r)); }
export async function setMember(id: number, off: boolean): Promise<Result> {
  const n = get<{ name: string }>("SELECT name FROM staff WHERE id=?", Number(id))?.name;
  return ownerMakes(() => `Switched ${off ? "off" : "on"} the login of ${n}`, () => { switchMember(Number(id), !!off); return []; }).then((r) => (r.ok ? { ok: true } : r));
}
export async function takeFromTeam(staffId: number, amount: number): Promise<Result> {
  const me = await needTeam("money");
  if (me.id === Number(staffId)) return { ok: false, error: "Someone else has to take in your cash." };
  const r = await guard(() => M.takeTeamCash(Number(staffId), Number(amount), me.name));
  if (r.ok) note(me, `Took ₹${Number(amount)} cash from ${get<{ name: string }>("SELECT name FROM staff WHERE id=?", Number(staffId))!.name}`);
  revalidatePath("/admin", "layout"); return r;
}
export async function undoTeamCash(id: number): Promise<Result> { const me = await needTeam("undo"), r = await guard(() => M.voidTeamCash(Number(id))); if (r.ok) note(me, "Undid a cash entry from the team"); revalidatePath("/admin", "layout"); return r; }
export async function feeSeen(id: number) { return teamDo("money", ["fee", id], "Found the payment of {} in the bank", () => run("UPDATE store_fees SET to_check=0 WHERE id=?", Number(id))); }

/* ---------- bringing in shops ---------- */
const KEYS = CATEGORIES.map((c) => c.key);
export async function saveLead(f: LeadInput): Promise<Result> {
  const me = await needTeam("onboard"), r = await guard(() => { addLead(me, f, KEYS); });
  if (r.ok) note(me, `Added the lead ${str(f.shop, 80)}`, { corner: Number(f.cornerId) || null });
  revalidatePath("/admin", "layout"); return r;
}
export async function logVisit(id: number, status: string, text: string, date: string): Promise<Result> {
  const me = await needTeam("onboard"), next = /^\d{4}-\d{2}-\d{2}$/.test(str(date, 10)) ? Date.parse(date + "T09:00:00+05:30") : null;
  const r = await guard(() => visitLead(me, Number(id), str(status, 12), str(text, 300), next)); revalidatePath("/admin", "layout"); return r;
}
/** A team member opens an account for a shopkeeper. The passcode is shown once, to hand over. */
export async function startShop(f: { cornerId: number; shop: string; owner: string; phone: string; cat: string; address: string; leadId?: number }): Promise<Opened & { id?: number }> {
  const me = await needTeam("onboard"), shop = str(f.shop, 80), owner = str(f.owner, 60), phone = cleanPhone(f.phone), passcode = newPasscode(), corner = Number(f.cornerId);
  if (shop.length < 2 || owner.length < 2) return { ok: false, error: "Enter the shop's name and the owner's name." };
  if (!phoneOk(phone)) return { ok: false, error: "Enter a valid 10-digit mobile number." };
  if (!KEYS.includes(f.cat as (typeof KEYS)[number])) return { ok: false, error: "Choose what they sell." };
  if (!corner || !reaches(me, corner) || get("SELECT 1 x FROM corners WHERE id=? AND demo=1", corner)) return { ok: false, error: "Choose one of your Corners." };
  let id = 0;
  const r = await guard(() => {
    const login = createShop({ cornerId: corner, shop, owner, phone, cat: f.cat, passcode }, me.id);
    id = get<{ r: number }>("SELECT ref_id r FROM staff WHERE id=?", login)!.r;
    run("UPDATE stores SET address=? WHERE id=?", str(f.address, 200) || null, id);
    run("UPDATE leads SET status='joined',next_at=NULL,store_id=?,updated_at=? WHERE (id=? AND staff_id=?) OR (phone=? AND store_id IS NULL AND phone<>'')", id, Date.now(), Number(f.leadId) || 0, me.id, phone);
  });
  if (!r.ok) return r;
  await refreshShop(id, `Started the shop ${shop}`); return { ok: true, username: phone, passcode, id };
}
export async function addNote(storeId: number, body: string): Promise<Result> {
  const me = await needTeam(), s = get<ShopRow>("SELECT corner_id,created_by,listed FROM stores WHERE id=?", Number(storeId)), text = str(body, 500);
  if (!s || !opensShop(me, s)) return { ok: false, error: "Shop not found." };
  if (text.length < 2) return { ok: false, error: "Write a note first." };
  run("INSERT INTO notes(store_id,who,body,at) VALUES(?,?,?,?)", Number(storeId), me.name, text, Date.now()); revalidatePath("/admin", "layout"); return { ok: true };
}
/** Gives a shop to another person to look after, for example when someone leaves. */
export async function giveShop(storeId: number, staffId: number): Promise<Result> {
  const to = get<{ name: string }>("SELECT name FROM staff WHERE id=? AND job IS NOT NULL AND off=0", Number(staffId));
  if (!to) return { ok: false, error: "Choose a team member." };
  return teamDo("approve", ["store", storeId], `{} is now looked after by ${to.name}`, () => { run("UPDATE stores SET created_by=? WHERE id=?", Number(staffId), Number(storeId)); run("UPDATE leads SET staff_id=? WHERE store_id=?", Number(staffId), Number(storeId)); });
}
export async function giveLead(id: number, staffId: number): Promise<Result> {
  const me = await needTeam("shops"), l = get<{ corner_id: number | null; shop: string }>("SELECT corner_id,shop FROM leads WHERE id=?", Number(id)), to = get<{ name: string }>("SELECT name FROM staff WHERE id=? AND job IS NOT NULL AND off=0", Number(staffId));
  if (!l || !to || !me.can("onboard") || !me.inCorner(l.corner_id)) return { ok: false, error: "Choose a lead and a team member." };
  run("UPDATE leads SET staff_id=? WHERE id=?", Number(staffId), Number(id)); note(me, `Gave the lead ${l.shop} to ${to.name}`, { corner: l.corner_id }); revalidatePath("/admin", "layout"); return { ok: true };
}
