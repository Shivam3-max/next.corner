import { rupees } from "@/lib/config";
import { all } from "@/lib/db";
import { cashWith, clock, dayStart } from "@/lib/money";
import { needStaff } from "@/lib/session";
import type { Order } from "@/lib/types";
export default async function Page() {
  const s = await needStaff("runner"), c = cashWith(s.ref_id)[0];
  const l = all<Pick<Order, "id" | "code" | "total" | "paid_how" | "delivered_at"> & { bags: number }>("SELECT o.id,o.code,o.total,o.paid_how,o.delivered_at,(SELECT count(*) FROM order_stores WHERE order_id=o.id AND status='picked') bags FROM orders o WHERE runner_id=? AND status='delivered' AND delivered_at>=? ORDER BY delivered_at DESC", s.ref_id, dayStart());
  const sum = (h: string) => l.filter((o) => o.paid_how === h).reduce((t, o) => t + o.total, 0);
  const given = all<{ id: number; amount: number; created_at: number }>("SELECT id,amount,created_at FROM handovers WHERE runner_id=? AND voided_at IS NULL ORDER BY id DESC LIMIT 5", s.ref_id);
  return <div className="runner"><section className="card cashbig"><small>Cash you are holding</small><b>{rupees(c.held)}</b><p>Hand this to your Corner Manager at the end of your shift. It drops when they record it.</p></section>
    <div className="stats"><div><b>{l.length}</b>delivered today</div><div><b>{l.reduce((t, o) => t + o.bags, 0)}</b>bags collected</div><div><b>{rupees(sum("cash"))}</b>cash today</div><div><b>{rupees(sum("upi") + sum("razorpay"))}</b>UPI and online</div></div>
    <section className="card"><h2>Today&apos;s deliveries</h2>{l.map((o) => <div className="jobline" key={o.id}><span className="grow"><b>{o.code}</b><small>{clock(o.delivered_at!)}</small></span><span>{o.paid_how === "cash" ? "Cash" : o.paid_how === "upi" ? "UPI" : "Online"}</span><b>{rupees(o.total)}</b></div>)}{!l.length && <p className="mute">Your deliveries show here.</p>}</section>
    {given.length > 0 && <section className="card"><h2>Cash you handed in</h2>{given.map((g) => <div className="jobline" key={g.id}><span className="grow">{clock(g.created_at)}</span><b>{rupees(g.amount)}</b></div>)}</section>}</div>;
}
