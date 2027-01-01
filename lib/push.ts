import { all, get, run } from "./db";
/** Phone alerts for the two apps, through Expo's free push service. Only an order number and a shop name are ever
    sent: never a customer's name, number or address. With no app installed there is nobody to send to, so nothing happens. */
type Note = { title: string; body: string; url: string; loud?: boolean };
type Dev = { token: string; app: string };
export const TOKEN = /^ExponentPushToken\[[\w-]{10,64}\]$/;
export async function send(to: Dev[], n: Note) {
  // Each app is its own project at Expo, and one request may not mix them.
  for (const app of ["shopper", "partner"]) {
    const list = to.filter((d) => d.app === app);
    for (let i = 0; i < list.length; i += 100) {
      const part = list.slice(i, i + 100);
      try {
        const r = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", signal: AbortSignal.timeout(8000), headers: { "Content-Type": "application/json", ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: "Bearer " + process.env.EXPO_ACCESS_TOKEN } : {}) },
          body: JSON.stringify(part.map((d) => ({ to: d.token, title: n.title, body: n.body, data: { url: n.url }, priority: "high", sound: n.loud ? "neworder.wav" : "default", channelId: n.loud ? "new-orders" : "updates", ttl: 1800 }))) });
        if (!r.ok) { console.error("Push failed", r.status); continue; }
        const out = ((await r.json()).data ?? []) as { status: string; details?: { error?: string } }[];
        out.forEach((x, k) => { if (x.details?.error === "DeviceNotRegistered") run("DELETE FROM devices WHERE token=?", part[k].token); });
      } catch { console.error("Push failed"); }
    }
  }
}
const staffOf = (role: string, where: string, ...p: number[]) => all<Dev>(`SELECT d.token,d.app FROM devices d JOIN staff s ON s.id=d.staff_id AND s.off=0 WHERE s.role='${role}' AND s.ref_id IN(${where})`, ...p);
export const tellStore = (id: number, n: Note) => send(staffOf("store", "?", id), n);
/** Before anyone takes the order every Runner in the Corner hears about it. After that, only the one who has it. */
export const tellRunners = (orderId: number, n: Note) => send(staffOf("runner", "SELECT r.id FROM runners r JOIN orders o ON o.corner_id=r.corner_id WHERE o.id=? AND (o.runner_id IS NULL OR o.runner_id=r.id)", orderId), n);
export const tellShopper = (customer: string, n: Note) => send(all<Dev>("SELECT token,app FROM devices WHERE customer=?", customer), n);

const SAY: Record<string, [string, string]> = {
  packing: ["Your order is being packed", "Your stores have started."],
  on_the_way: ["Your Runner is on the way", "Keep your delivery code ready."],
  delivered: ["Delivered", "Thanks for shopping at your Corner."],
  cancelled: ["Your order was cancelled", "You don't have to pay for it."],
};
export async function tellProgress(orderId: number) {
  const o = get<{ code: string; customer: string; status: string; refund_due: number }>("SELECT code,customer,status,refund_due FROM orders WHERE id=?", orderId), s = o && SAY[o.status];
  if (o && s) await tellShopper(o.customer, { title: s[0], body: `${o.code}. ${o.status === "cancelled" && o.refund_due ? "We'll send your money back." : s[1]}`, url: "/orders/" + o.code });
}
