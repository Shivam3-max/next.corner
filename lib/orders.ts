import { randomInt } from "node:crypto";
import { all, get, run, tx } from "./db";
import { RULES } from "./config";
import { laterOf, slotFor } from "./hours";
import { metres, reach, spot } from "./geo";
import { orderPrint, printLines, ticketOf } from "./prints";
import type { Corner, Order, Part, Item, Product } from "./types";

export class UserError extends Error {}
const fail = (m: string): never => { throw new UserError(m); };

/** 1 when shop "s" can't take new orders: Admin has not approved it, it paused itself, has never paid, or its fee ran out more than five days ago.
    Worked out on every read, so a shop reopens the moment its payment is recorded. */
export const CLOSED = `(s.listed=0 OR s.paused=1 OR COALESCE((SELECT max(ends) FROM store_fees WHERE store_id=s.id AND voided_at IS NULL),0)<=unixepoch()*1000-${RULES.feeGraceDays * 864e5})`;
export const PRODUCT_SQL = `SELECT p.id,p.store_id,p.cat,p.sub,p.name,p.unit,p.mrp,p.price,p.art,p.color,p.photo,p.in_stock,p.master_id,
  s.name store_name,s.slug store_slug,s.opens,s.closes,s.off_days,${CLOSED} paused FROM products p JOIN stores s ON s.id=p.store_id`;

/** Products have positive IDs. A negative one is a print job, which only the person who sent the file can price or order. */
export function priceBag(cornerId: number, bag: Record<string, number>, customer: string | null = null) {
  const every = Object.keys(bag).map(Number).filter(Number.isInteger).slice(0, 80), ids = every.filter((i) => i > 0), jobs = every.filter((i) => i < 0 && Number(bag[i]) > 0).map((i) => -i);
  if (!every.length) return { lines: [], subtotal: 0, fee: 0, total: 0, slot: null, later: [] };
  const rows = !ids.length ? [] : all<Product>(`${PRODUCT_SQL} WHERE s.corner_id=? AND p.id IN (${ids.map(() => "?").join(",")})`, cornerId, ...ids);
  const goods = rows.map((p) => {
    const n = Number(bag[p.id]);
    const qty = Number.isInteger(n) ? Math.min(RULES.maxQty, Math.max(0, n)) : 0;
    return { ...p, qty, available: !!p.in_stock && !p.paused };
  }).filter((l) => l.qty > 0);
  const lines: (Product & { qty: number; available: boolean })[] = [...goods, ...printLines(cornerId, jobs, customer)];
  const subtotal = lines.filter((l) => l.available).reduce((t, l) => t + l.price * l.qty, 0);
  const fee = subtotal ? RULES.deliveryFee : 0;
  // One Bag is one delivery, so it waits until every shop in it is open.
  const shops = [...new Map(lines.filter((l) => l.available).map((l) => [l.store_id, l])).values()];
  const later = shops.flatMap((l) => { const t = laterOf(l); return t ? [{ id: l.store_id, name: l.store_name, opens: t }] : []; });
  return { lines, subtotal, fee, total: subtotal + fee, slot: slotFor(shops), later };
}

export type NewOrder = { customer: string; cornerId: number; bag: Record<string, number>; expected: number; name: string; phone: string; address: string; note: string; pay: string; lat?: number; lng?: number;
  /** The delivery time the shopper saw. Checked, so nobody is surprised when a shop shuts during checkout. */
  slot?: string };

export function placeOrder(o: NewOrder): string {
  const name = o.name.trim(), phone = o.phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, ""), address = o.address.trim();
  if (name.length < 2 || name.length > 60) fail("Please enter your name.");
  if (!/^[6-9]\d{9}$/.test(phone)) fail("Please enter a valid 10-digit mobile number.");
  if (address.length < 8 || address.length > 300) fail("Please enter your full address.");
  if (o.pay !== "cash" && o.pay !== "upi") fail("Please choose how you will pay.");
  return tx(() => {
    const corner = get<Corner>("SELECT * FROM corners WHERE id=?", o.cornerId);
    if (corner?.status !== "live") return fail("This Corner is not open for orders yet.");
    const door = spot(o.lat, o.lng);
    if (door && metres(door, corner) > reach(corner.radius_m)) fail(`That point on the map is too far from ${corner.name}. Move it to your door, or remove it.`);
    const q = priceBag(o.cornerId, o.bag, o.customer);
    if (!q.lines.length) fail("Your Bag is empty.");
    const gone = q.lines.find((l) => !l.available);
    if (gone?.paused) fail(`${gone.store_name} just closed. Remove its items to continue.`);
    if (gone && gone.id < 0) fail("Your print can't be done any more. Remove it, then set it up again.");
    if (gone) fail(`${gone.name} just went out of stock. Remove it to continue.`);
    if (q.subtotal < RULES.minBag) fail(`The minimum Bag is ₹${RULES.minBag}.`);
    if (q.total !== o.expected) fail("A price changed. Please check the new total and order again.");
    if (!q.slot) return fail("These shops are never open at the same time. Please order from them separately.");
    if (o.slot !== undefined && o.slot !== q.slot.label) fail("The delivery time changed. Please check it and order again.");
    const id = Number(run(
      `INSERT INTO orders(customer,corner_id,name,phone,address,note,pay,subtotal,fee,total,lat,lng,status,otp,slot,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'placed',?,?,?)`,
      o.customer, o.cornerId, name, phone, address, o.note.trim().slice(0, 200), o.pay, q.subtotal, q.fee, q.total, door?.lat ?? null, door?.lng ?? null,
      String(randomInt(1000, 10000)), q.slot.dated, Date.now()).lastInsertRowid);
    const code = "NC" + (1000 + id);
    run("UPDATE orders SET code=? WHERE id=?", code, id);
    for (const sid of new Set(q.lines.map((l) => l.store_id))) {
      const mine = q.lines.filter((l) => l.store_id === sid);
      const pid = Number(run("INSERT INTO order_stores(order_id,store_id,status,subtotal) VALUES(?,?,'new',?)", id, sid, mine.reduce((t, l) => t + l.price * l.qty, 0)).lastInsertRowid);
      for (const l of mine) { run("INSERT INTO order_items(order_store_id,product_id,name,unit,art,color,price,qty) VALUES(?,?,?,?,?,?,?,?)", pid, l.id, l.name, l.unit, l.art, l.color, l.price, l.qty); if (l.id < 0) orderPrint(-l.id, id); }
    }
    return code;
  });
}

/** Re-derives totals and overall status from the store parts. Call inside a transaction. */
function settle(orderId: number) {
  run(`UPDATE order_stores SET subtotal=(SELECT COALESCE(sum(price*qty),0) FROM order_items WHERE order_store_id=order_stores.id AND ok=1) WHERE order_id=?`, orderId);
  const parts = all<{ status: string; subtotal: number }>("SELECT status,subtotal FROM order_stores WHERE order_id=?", orderId);
  const live = parts.filter((p) => p.status !== "rejected");
  const o = get<Order>("SELECT * FROM orders WHERE id=?", orderId)!;
  if (!live.length) {
    run("UPDATE orders SET status='cancelled',subtotal=0,fee=0,total=0 WHERE id=?", orderId);
    return;
  }
  const subtotal = live.reduce((t, p) => t + p.subtotal, 0);
  // The fee is fixed at checkout: a store running out of stock never makes delivery cost more.
  const status = live.every((p) => p.status === "picked") ? "on_the_way" : live.some((p) => p.status !== "new") ? "packing" : "placed";
  run("UPDATE orders SET subtotal=?,total=?,status=? WHERE id=?", subtotal, subtotal + o.fee, status, orderId);
}

const openPart = (partId: number, storeId: number) => {
  const p = get<{ id: number; order_id: number; status: string; ostatus: string }>(
    "SELECT x.id,x.order_id,x.status,o.status ostatus FROM order_stores x JOIN orders o ON o.id=x.order_id WHERE x.id=? AND x.store_id=?", partId, storeId);
  if (!p) return fail("Order not found.");
  if (p.ostatus === "cancelled" || p.ostatus === "delivered") return fail("This order is already closed.");
  return p;
};

export function storeStep(partId: number, storeId: number, to: "accepted" | "ready" | "rejected") {
  tx(() => {
    const p = openPart(partId, storeId);
    const allowed = to === "accepted" ? p.status === "new" : to === "ready" ? p.status === "accepted" : p.status === "new" || p.status === "accepted";
    if (!allowed) fail("This order has already moved on. Refresh to see it.");
    run(`UPDATE order_stores SET status=?${to === "rejected" ? "" : `,${to}_at=${Date.now()}`} WHERE id=?`, to, partId);
    settle(p.order_id);
  });
}

export function itemUnavailable(itemId: number, storeId: number) {
  tx(() => {
    const it = get<{ order_store_id: number; product_id: number }>("SELECT i.order_store_id,i.product_id FROM order_items i JOIN order_stores x ON x.id=i.order_store_id WHERE i.id=? AND x.store_id=? AND i.ok=1", itemId, storeId);
    if (!it) return fail("Item not found.");
    const p = openPart(it.order_store_id, storeId);
    if (p.status !== "new" && p.status !== "accepted") fail("This order is already packed.");
    run("UPDATE order_items SET ok=0 WHERE id=?", itemId);
    run("UPDATE products SET in_stock=0 WHERE id=? AND store_id=?", it.product_id, storeId);
    const left = get<{ n: number }>("SELECT count(*) n FROM order_items WHERE order_store_id=? AND ok=1", it.order_store_id)!.n;
    if (!left) run("UPDATE order_stores SET status='rejected' WHERE id=?", it.order_store_id);
    settle(p.order_id);
  });
}

export function pickUp(partId: number, runnerId: number) {
  tx(() => {
    const p = get<{ order_id: number; status: string; runner_id: number | null }>(
      `SELECT x.order_id,x.status,o.runner_id FROM order_stores x JOIN orders o ON o.id=x.order_id JOIN runners r ON r.corner_id=o.corner_id WHERE x.id=? AND r.id=? AND o.status NOT IN('cancelled','delivered')`, partId, runnerId);
    if (!p) return fail("Pickup not found.");
    if (p.runner_id && p.runner_id !== runnerId) fail("Another Runner has this order.");
    if (p.status !== "ready") fail("The store has not finished packing this yet.");
    run("UPDATE order_stores SET status='picked',picked_at=? WHERE id=?", Date.now(), partId);
    run("UPDATE orders SET runner_id=? WHERE id=?", runnerId, p.order_id);
    settle(p.order_id);
  });
}

export function deliver(orderId: number, runnerId: number, otp: string, how = "", ref = "") {
  // The wrong-code counter must survive, so failure is reported after the transaction commits.
  const error = tx(() => {
    const o = get<Order>("SELECT * FROM orders WHERE id=? AND runner_id=?", orderId, runnerId);
    if (!o || o.status !== "on_the_way") return "This order is not out for delivery.";
    if (o.otp_tries >= 5) return "Too many wrong codes. Ask the Corner Manager to help.";
    if (o.otp !== otp.trim()) {
      run("UPDATE orders SET otp_tries=otp_tries+1 WHERE id=?", orderId);
      return "That code does not match. Ask the customer to read it again.";
    }
    if (!o.paid_at) {
      if (how !== "cash" && how !== "upi") return "Choose how the customer paid: cash or UPI.";
      run("UPDATE orders SET paid_at=?,paid_how=?,paid_ref=? WHERE id=?", Date.now(), how, how === "upi" ? ref.trim().slice(0, 40) : "", orderId);
    }
    run("UPDATE orders SET status='delivered',delivered_at=? WHERE id=?", Date.now(), orderId);
    return "";
  });
  if (error) fail(error);
}

export function cancelByCustomer(code: string, customer: string) {
  tx(() => {
    const o = get<Order>("SELECT * FROM orders WHERE code=? AND customer=?", code, customer);
    if (!o) return fail("Order not found.");
    if (o.status !== "placed") fail("A store has already started packing, so this can't be cancelled here.");
    run("UPDATE order_stores SET status='rejected' WHERE order_id=?", o.id);
    settle(o.id);
  });
}

export function cancelByAdmin(orderId: number) {
  tx(() => {
    const o = get<Order>("SELECT * FROM orders WHERE id=?", orderId);
    if (!o || o.status === "delivered" || o.status === "cancelled") return fail("This order is already closed.");
    if (o.paid_at) run("UPDATE orders SET refund_due=? WHERE id=?", o.total, orderId);
    run("UPDATE order_stores SET status='rejected' WHERE order_id=?", orderId);
    settle(orderId);
  });
}

export function partsOf(orderId: number, storeId?: number): Part[] {
  const parts = all<Part>(`SELECT x.*,s.name store_name,s.color store_color FROM order_stores x JOIN stores s ON s.id=x.store_id WHERE x.order_id=? ${storeId ? "AND x.store_id=" + Number(storeId) : ""} ORDER BY x.id`, orderId);
  return parts.map((p) => ({ ...p, items: all<Item>("SELECT i.*,p.photo FROM order_items i LEFT JOIN products p ON p.id=i.product_id WHERE i.order_store_id=? ORDER BY i.id", p.id).map((i) => (i.product_id < 0 ? { ...i, print: ticketOf(i.product_id, orderId) } : i)) }));
}
