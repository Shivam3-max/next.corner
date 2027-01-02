import { randomBytes } from "node:crypto";
import { get, run, tx } from "./db";
import { UserError } from "./orders";
import { erasePrintsOf } from "./prints";

const link = (device: string, customer: string) => run("INSERT INTO links VALUES(?,?) ON CONFLICT(device) DO UPDATE SET customer=excluded.customer", device, customer);
export const phoneOf = (customer: string | null) => (customer ? get<{ phone: string }>("SELECT phone FROM accounts WHERE customer=?", customer)?.phone ?? null : null);

/** Called only after a code sent to this number was typed back correctly.
    `switchTo` is true on the sign-in form. At checkout a different number is just a contact number, so the account stays. */
export function joinAccount(device: string, me: string, phone: string, switchTo: boolean): string {
  return tx(() => {
    const has = get<{ customer: string }>("SELECT customer FROM accounts WHERE phone=?", phone)?.customer, mine = phoneOf(me);
    if (has === me || (mine && !switchTo)) return me;
    if (has) {
      // Orders made on this phone before signing in come along.
      if (!mine) { for (const t of ["orders", "questions", "devices", "print_jobs"]) run(`UPDATE ${t} SET customer=? WHERE customer=?`, has, me); run("DELETE FROM phone_codes WHERE customer=?", me); }
      link(device, has); return has;
    }
    const who = mine ? randomBytes(32).toString("hex") : me;
    run("INSERT INTO accounts VALUES(?,?,?)", phone, who, Date.now());
    if (who !== me) link(device, who);
    return who;
  });
}
/** Removes the person, keeps the bill: tax law needs the amounts, not the name. */
export function forget(customer: string) {
  tx(() => {
    if (get("SELECT 1 x FROM orders WHERE customer=? AND status IN('placed','packing','on_the_way')", customer)) throw new UserError("You have an order on the way. Delete your details after it arrives.");
    if (get("SELECT 1 x FROM orders WHERE customer=? AND refund_due>0 AND refunded_at IS NULL", customer)) throw new UserError("We still owe you a refund. Delete your details after it reaches you.");
    run("UPDATE orders SET name='Deleted',phone='',address='',note='',lat=NULL,lng=NULL,customer='deleted' WHERE customer=?", customer);
    run("DELETE FROM swaps WHERE status='open' AND order_item_id IN(SELECT i.id FROM order_items i JOIN order_stores x ON x.id=i.order_store_id JOIN orders o ON o.id=x.order_id WHERE o.customer='deleted')");
    erasePrintsOf(customer);
    for (const t of ["questions", "phone_codes", "devices", "accounts", "links"]) run(`DELETE FROM ${t} WHERE customer=?`, customer);
  });
}
