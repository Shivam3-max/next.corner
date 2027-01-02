import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.DATABASE_FILE = join(mkdtempSync(join(tmpdir(), "nc-")), "t.db");
const { all, get, run, checkPass } = await import("../lib/db.ts"), S = await import("../lib/staffing.ts"), T = await import("../lib/team.ts"), M = await import("../lib/money.ts"), SH = await import("../lib/shops.ts"), R = await import("../lib/reports.ts"), { CATEGORIES } = await import("../lib/catalog.ts");
const row = (u) => get("SELECT * FROM staff WHERE username=?", u), me = (u) => T.meOf(row(u)), CATS = CATEGORIES.map((c) => c.key), corner = get("SELECT id FROM corners WHERE demo=0 ORDER BY id").id;
const logins = S.starterTeam();
const lead = (x = {}) => ({ cornerId: corner, area: "", shop: "Test Shop", owner: "Asha", phone: "", cat: CATS[0], address: "Shop 1", ...x });

test("the starter team has six logins with different passcodes, and only hashes are kept", () => {
  assert.deepEqual(logins.map((l) => l.username), ["manager-1", "field-1", "field-2", "accounts-1", "support-1", "catalogue-1"]);
  assert.equal(new Set(logins.map((l) => l.passcode)).size, 6);
  for (const l of logins) { const r = row(l.username); assert.equal(r.role, "admin"); assert.equal(r.must_change, 1); assert.ok(l.passcode.length >= 12); assert.ok(!r.pass.includes(l.passcode)); assert.ok(checkPass(l.passcode, r.pass)); }
  assert.throws(() => S.starterTeam(), /already/);
});
test("each job can do only its own work", () => {
  const can = (u) => T.PERM_KEYS.filter((p) => me(u).can(p));
  assert.deepEqual(can("field-1"), ["onboard"]); assert.deepEqual(can("support-1"), ["orders", "customers"]); assert.deepEqual(can("catalogue-1"), ["shops"]);
  assert.deepEqual(can("accounts-1"), ["fees", "money", "undo", "reports", "export"]); assert.ok(!can("manager-1").includes("money"));
  const owner = T.meOf(get("SELECT * FROM staff WHERE role='admin' AND job IS NULL")); assert.ok(owner.owner && T.PERM_KEYS.every(owner.can)); for (const l of logins) assert.equal(me(l.username).owner, false);
  assert.equal(T.homeOf(me("field-1")), "/admin/my"); assert.equal(T.homeOf(me("accounts-1")), "/admin/money"); assert.equal(T.homeOf(me("catalogue-1")), "/admin/growth");
});
test("broken or unknown permissions give nothing", () => {
  const r = row("field-1"); for (const perms of [null, "", "{", '"orders"', '["owner","x"]']) assert.deepEqual(T.permsOf({ ...r, perms }), []);
  assert.deepEqual(T.cornersOf({ ...r, corners: "broken" }), []);
  const f = { name: "Ravi", phone: "", job: "field", perms: ["onboard"], corners: null, target: 5 };
  for (const bad of [{ perms: [] }, { perms: ["root"] }, { job: "owner" }, { name: "" }, { phone: "123" }, { corners: [] }, { corners: [999999] }, { target: -1 }]) assert.throws(() => S.addMember({ ...f, ...bad }));
});
test("a person limited to some Corners stays there", () => {
  const l = S.addMember({ name: "Mina", phone: "", job: "manager", perms: [...T.JOBS.manager.perms], corners: [corner], target: 0 }), m = me(l.username);
  assert.ok(m.inCorner(corner)); assert.ok(!m.inCorner(corner + 999)); assert.ok(!m.inCorner(null));
});
test("field people keep separate leads, and the same shop isn't chased twice", () => {
  const a = me("field-1"), b = me("field-2"), id = S.addLead(a, lead({ phone: "9811111111" }), CATS);
  assert.throws(() => S.addLead(b, lead({ phone: "+91 98111 11111" }), CATS), /already has this shop/);
  assert.equal(S.leadsFor(a).length, 1); assert.equal(S.leadsFor(b).length, 0); assert.equal(S.leadsFor(me("manager-1")).length, 1);
  assert.throws(() => S.visitLead(b, id, "interested", "", null), /not found/); assert.throws(() => S.visitLead(a, id, "joined", "", null));
  S.visitLead(a, id, "later", "Call after Diwali", Date.now() + 864e5); const l = S.leadsFor(a)[0]; assert.equal(l.visits, 1); assert.equal(l.last, "Call after Diwali");
  for (let i = 0; i < 5; i++) S.addLead(b, lead({ shop: "Other " + i }), CATS); assert.equal(S.leadsFor(a, "1=1", 2).length, 1);
});
test("fee cash stays on the field person's name until someone takes it in", () => {
  const f = me("field-1"), login = SH.createShop({ cornerId: corner, shop: "Field Shop", owner: "Asha", phone: "9822222222", cat: CATS[0], passcode: "a-passcode-1" }, f.id), shop = get("SELECT ref_id r FROM staff WHERE id=?", login).r;
  assert.equal(get("SELECT created_by c FROM stores WHERE id=?", shop).c, f.id);
  const first = M.recordFee(shop, "cash", "", Date.now(), { id: f.id, office: false }); assert.equal(M.teamCash(f.id)[0].held, 1999);
  assert.throws(() => M.takeTeamCash(f.id, 2000, "Owner")); M.takeTeamCash(f.id, 1000, "Owner"); assert.equal(M.teamCash(f.id)[0].held, 999);
  M.voidTeamCash(get("SELECT max(id) i FROM cash_ins").i); assert.equal(M.teamCash(f.id)[0].held, 1999); M.voidFee(first); assert.equal(M.teamCash(f.id)[0].held, 0);
  const online = M.recordFee(shop, "online", "UTR12345", Date.now(), { id: f.id, office: false }); assert.equal(get("SELECT to_check t FROM store_fees WHERE id=?", online).t, 1); assert.equal(M.teamCash(f.id)[0].held, 0);
  const office = M.recordFee(shop, "cash", "", Date.now(), { id: row("accounts-1").id, office: true }); assert.equal(get("SELECT held_by h FROM store_fees WHERE id=?", office).h, null);
  const s = S.scores(0, f.id)[0]; assert.deepEqual([s.shops, s.paid, s.live, s.target], [1, 1, 0, 15]);
  const ids = new Set([corner]); assert.ok(R.todos(ids, () => true).some((t) => t.key === "feecheck")); assert.ok(!R.todos(ids, () => false).length);
});
test("switching a login off signs the person out at once, and a new passcode must be changed", () => {
  const r = row("support-1"); run("INSERT INTO sessions VALUES('tok',?,?)", r.id, Date.now() + 1e6); S.switchMember(r.id, true);
  assert.equal(get("SELECT count(*) n FROM sessions WHERE staff_id=?", r.id).n, 0); assert.equal(row("support-1").off, 1);
  run("UPDATE staff SET must_change=0 WHERE id=?", r.id); const n = S.freshPasscode(r.id); assert.ok(checkPass(n.passcode, row("support-1").pass)); assert.equal(row("support-1").must_change, 1);
  const owner = get("SELECT id FROM staff WHERE role='admin' AND job IS NULL").id, shop = get("SELECT id FROM staff WHERE role='store'").id; for (const id of [owner, shop]) { assert.throws(() => S.freshPasscode(id)); assert.throws(() => S.switchMember(id, true)); }
});
test("history keeps who, what and which Corner", () => {
  const s = get("SELECT id,corner_id c FROM stores LIMIT 1"); S.note(me("manager-1"), "Changed hours", { store: s.id }); const a = get("SELECT * FROM activity ORDER BY id DESC");
  assert.deepEqual([a.who, a.what, a.store_id, a.corner_id], ["Corner Manager 1", "Changed hours", s.id, s.c]);
});
test("searches are counted without personal details", () => {
  const ids = new Set([corner]), s = R.span(7); for (const q of ["pan", "pane", "paneer", "Paneer ", "9876543210", "me@mail.com", "ab"]) R.countSearch(corner, q, 0); R.countSearch(corner, "milk", 4);
  assert.deepEqual(all("SELECT q FROM searches ORDER BY q").map((x) => x.q), ["milk", "pan", "pane", "paneer"]);
  assert.deepEqual(R.searched(ids, s, true).map((x) => [x.q, x.n]), [["paneer", 2]]); assert.deepEqual(R.searched(ids, s, false).map((x) => x.q), ["milk"]); assert.equal(R.searched(new Set(), s, true).length, 0);
});
test("reports add up and stay inside the chosen Corner", () => {
  const ids = new Set([corner]), s = R.span(7), put = (code, phone, total, status, at, c = corner) => run("INSERT INTO orders(code,customer,corner_id,name,phone,address,note,subtotal,fee,total,status,otp,created_at,delivered_at,slot) VALUES(?,?,?,?,?,'x','',?,20,?,?,'1234',?,?,'15–30 min')", code, phone, c, "N " + phone, phone, total - 20, total, status, at, status === "delivered" ? at + 12e5 : null);
  const now = Date.now(), other = Number(run("INSERT INTO corners(slug,name,city,pins,lat,lng,status) VALUES('o','O','C','[]',0,0,'live')").lastInsertRowid);
  put("A1", "9000000001", 120, "delivered", now - 6e4); put("A2", "9000000001", 220, "delivered", now - 5e4); put("A3", "9000000002", 320, "cancelled", now - 4e4); put("A4", "9000000003", 520, "delivered", s.was + 1e6); put("A5", "9000000004", 999, "delivered", now - 3e4, other);
  const k = R.kpis(ids, s); assert.deepEqual([k.now.placed, k.now.delivered, k.now.cancelled, k.now.sales, k.now.people, k.now.fresh, Math.round(k.now.mins)], [3, 2, 1, 340, 1, 1, 20]); assert.equal(k.was.sales, 520); assert.equal(R.change(340, 520), -35); assert.equal(R.change(5, 0), null);
  for (const f of [R.byDay, R.byHour]) { const p = f(ids, s); assert.equal(p.reduce((t, x) => t + x.sales, 0), 340); assert.equal(p.reduce((t, x) => t + x.orders, 0), 3); } assert.equal(R.byDay(ids, s).length, 7); assert.equal(R.byDay(ids, s)[6].orders + R.byDay(ids, s)[5].orders, 3);
  assert.deepEqual(R.customers(ids).map((c) => c.phone).sort(), ["9000000001", "9000000003"]); assert.ok(Array.isArray(R.shopHealth(ids, s))); R.topProducts(ids, s); R.missed(ids, s); R.byCategory(ids, s); R.runnerWork(ids, s); R.feePicture(ids);
});
test("downloads are safe to open in Excel", () => {
  const t = R.csv([["Name", "n"], ["=HYPERLINK(1)", -5], ['A "b", c', null]]); assert.equal(t, "\uFEFFName,n\r\n'=HYPERLINK(1),-5\r\n\"A \"\"b\"\", c\",");
});
