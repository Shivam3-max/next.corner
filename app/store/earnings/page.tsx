import { RULES, rupees } from "@/lib/config";
import { storeMonth } from "@/lib/money";
import { needStaff } from "@/lib/session";
export default async function Page() {
  const s = await needStaff("store"), m = storeMonth(null, s.ref_id)[0];
  return <><h1 className="h1">This month so far</h1><section className="card bill"><dl><div><dt>Delivered orders</dt><dd>{m.orders}</dd></div><div><dt>Sales</dt><dd>{rupees(m.sales)}</dd></div><div><dt>Delivery share, {rupees(RULES.storePerOrder)} an order</dt><dd>−{rupees(m.perOrder)}</dd></div><div><dt>Monthly Spot</dt><dd>−{rupees(m.monthly)}</dd></div><div className="sum"><dt>{m.net < 0 ? "Still to cover" : "Comes to you"}</dt><dd>{rupees(Math.abs(m.net))}</dd></div></dl><p className="mute">Before GST. Money is settled by your Corner Manager until online payouts are connected.</p></section></>;
}
