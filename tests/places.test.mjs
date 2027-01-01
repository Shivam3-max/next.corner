import "./hooks.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "nc-places-"));
process.env.DEMO_SHOPS = "1";
const P = await import("../lib/pins.ts"), G = await import("../lib/geo.ts"), T = await import("../lib/track.ts"), A = await import("../lib/account.ts"), O = await import("../lib/orders.ts");
const { all, get, run } = await import("../lib/db.ts");

test("pin codes from every corner of India have a place name", () => {
  for (const [pin, district, state] of [["160023", "Chandigarh", "Chandigarh"], ["110001", "Central Delhi", "Delhi"], ["400050", "Mumbai", "Maharashtra"], ["560001", "Bengaluru", "Karnataka"], ["682555", "Lakshadweep", "Lakshadweep"], ["744101", "South Andaman", "Andaman and Nicobar Islands"], ["194101", "Leh", "Ladakh"], ["737101", "East Sikkim", "Sikkim"]]) {
    const i = P.pinInfo(pin); assert.ok(i, pin); assert.equal(i.district, district); assert.equal(i.state, state); assert.ok(i.places.length > 0);
  }
  assert.equal(P.pinInfo("999999"), null);
});
test("places read the way people say them", () => {
  assert.equal(P.placeLine("160023"), "Sector 23, Chandigarh 160023");
  assert.equal(P.placeLine("140603", "Zirakpur"), "Zirakpur, Mohali, Punjab 140603");
  assert.equal(P.placeLine("140603", "Made Up"), "Punjab 140603");
  assert.equal(P.pinIn("House 4, 160 023 Chandigarh"), "160023"); assert.equal(P.pinIn("9876543210"), null);
});
test("search finds names, part pins and near places first", () => {
  const chd = { lat: 30.74, lng: 76.77 };
  assert.equal(P.suggest("sector 23", 8, chd)[0].pin, "160023");
  assert.equal(P.suggest("sec 23 chandigarh", 8, chd)[0].pin, "160023");
  assert.equal(P.suggest("zirakpur", 8, chd)[0].pin, "140603");
  assert.ok(P.suggest("1600", 8).every((x) => x.pin.startsWith("1600")));
  assert.ok(P.suggest("andheri west", 8).some((x) => x.district === "Mumbai"));
  for (const bad of ["", "a", '"', "' OR 1=1", "*", "AND OR NOT", "near(", "९".repeat(90)]) assert.ok(Array.isArray(P.suggest(bad)));
});
const pid = get("SELECT p.id,p.price,p.store_id FROM products p JOIN stores s ON s.id=p.store_id WHERE p.price>100 AND p.price<400 ORDER BY p.id LIMIT 1");
const corner = get("SELECT * FROM corners WHERE id=1");
const order = (x = {}) => get("SELECT * FROM orders WHERE code=?", O.placeOrder({ customer: "me", cornerId: 1, bag: { [pid.id]: 1 }, expected: pid.price + 20, name: "Test Shopper", phone: "9876543210", address: "House 1, Test Street", note: "", pay: "cash", ...x }));
test("a door point is optional, kept, and must be near the Corner", () => {
  assert.equal(order().lat, null);
  const o = order({ lat: corner.lat + 0.002, lng: corner.lng }); assert.equal(o.lat, corner.lat + 0.002);
  assert.throws(() => order({ lat: 28.6, lng: 77.2 }), /too far/);
  assert.equal(order({ lat: 0, lng: 0 }).lat, null); assert.equal(order({ lat: "x", lng: 76 }).lat, null);
  run("UPDATE orders SET status='cancelled'");
});
test("a Runner's position lives only as long as the trip", () => {
  const r = get("SELECT id FROM runners").id, here = [corner.lat, corner.lng];
  assert.equal(T.saveSpot(r, ...here), false); assert.equal(T.runnerSpot(r), null);
  const o = order(), part = O.partsOf(o.id)[0];
  O.storeStep(part.id, part.store_id, "accepted"); O.storeStep(part.id, part.store_id, "ready"); O.pickUp(part.id, r);
  assert.equal(T.saveSpot(r, ...here), true); assert.equal(T.runnerSpot(r).lat, corner.lat); assert.equal(T.runnersOut(1).length, 1);
  const pass = T.newTracker(r); assert.equal(T.trackerOf(pass), r); assert.equal(T.trackerOf("0".repeat(48)), null);
  run("UPDATE staff SET off=1 WHERE role='runner'"); assert.equal(T.trackerOf(pass), null); run("UPDATE staff SET off=0");
  run("UPDATE runner_spots SET at=at-600000"); assert.equal(T.runnerSpot(r), null);
  O.deliver(o.id, r, o.otp, "cash"); assert.equal(T.saveSpot(r, ...here), false); assert.equal(all("SELECT * FROM runner_spots").length, 0);
});
test("website and app share one account after the same number is confirmed", () => {
  const web = order({ customer: "web" }); assert.equal(A.joinAccount("web", "web", "9000000001", false), "web");
  order({ customer: "app" });
  assert.equal(A.joinAccount("app", "app", "9000000001", true), "web");
  assert.equal(get("SELECT customer FROM links WHERE device='app'").customer, "web");
  assert.equal(all("SELECT id FROM orders WHERE customer='web'").length, 2);
  // Another number typed at checkout is a contact number, never a switch of account.
  order({ customer: "z" }); A.joinAccount("z", "z", "9000000002", false);
  assert.equal(A.joinAccount("app", "web", "9000000002", false), "web");
  assert.equal(A.joinAccount("app", "web", "9000000002", true), "z");
  assert.equal(all("SELECT id FROM orders WHERE customer='web'").length, 2, "a signed-in person's orders never move to someone else");
  assert.throws(() => A.forget("web"), /on the way/);
  run("UPDATE orders SET status='delivered' WHERE customer='web'"); A.forget("web");
  const gone = get("SELECT * FROM orders WHERE id=?", web.id); assert.equal(gone.name + gone.phone + gone.address, "Deleted"); assert.equal(gone.total, web.total);
  assert.equal(get("SELECT 1 x FROM accounts WHERE phone='9000000001'"), undefined);
});
test("distances read simply and directions open Google Maps", () => {
  assert.equal(G.distance(430), "450 m"); assert.equal(G.distance(1260), "1.3 km"); assert.equal(G.ridingMinutes(1000), 5);
  const u = new URL(G.directions({ lat: 30.7, lng: 76.7 }, [{ lat: 30.71, lng: 76.71 }])); assert.equal(u.searchParams.get("destination"), "30.7,76.7"); assert.equal(u.searchParams.get("waypoints"), "30.71,76.71");
});
