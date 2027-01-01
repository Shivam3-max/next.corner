import Link from "next/link";
import Qr from "@/components/Qr";
import { RULES, rupees } from "@/lib/config";
import { all, get } from "@/lib/db";
import { FEE } from "@/lib/labels";
import { clock, day, feesOf, feeState, paidUntil, payoutsDue, receiptNo, storeMonth } from "@/lib/money";
import { needStaff } from "@/lib/session";
import { settings, upiLink } from "@/lib/settings";
export default async function Page() {
  const s = await needStaff("store"), id = s.ref_id, m = storeMonth(null, id)[0], due = payoutsDue(id)[0], f = feeState(paidUntil(id)), b = settings();
  const name = get<{ name: string }>("SELECT name FROM stores WHERE id=?", id)!.name, link = f.state === "ok" ? null : upiLink(b, RULES.storeFee, "Shop fee " + name.slice(0, 30));
  const paid = all<{ id: number; amount: number; orders: number; method: string; ref: string; created_at: number }>("SELECT * FROM payouts WHERE store_id=? AND voided_at IS NULL ORDER BY id DESC LIMIT 20", id);
  return <div className="split"><div><section className="card bill"><h2>Coming to you next</h2>{due ? <dl><div><dt>{due.orders} delivered order{due.orders === 1 ? "" : "s"}</dt><dd>{rupees(due.sales)}</dd></div><div><dt>Delivery share, {rupees(RULES.storePerOrder)} an order</dt><dd>−{rupees(due.share)}</dd></div><div className="sum"><dt>{due.amount < 0 ? "Carries forward" : "We pay you"}</dt><dd>{due.amount < 0 ? "−" : ""}{rupees(Math.abs(due.amount))}</dd></div></dl> : <p className="mute">You are fully paid. New orders add up here once delivered.</p>}<p className="mute">Shoppers pay NextCorner once for the whole Bag. We then pay each shop its own part.</p></section>
      <section className="card"><h2>Payments we sent you</h2>{paid.map((p) => <div className="jobline" key={p.id}><span className="grow"><b>{rupees(p.amount)}</b><small>{clock(p.created_at)} · {p.orders} order{p.orders === 1 ? "" : "s"}</small></span><small>{p.method === "cash" ? "Cash" : `Ref ${p.ref}`}</small></div>)}{!paid.length && <p className="mute">Nothing yet.</p>}</section>
      <section className="card bill"><h2>This month so far</h2><dl><div><dt>Delivered orders</dt><dd>{m.orders}</dd></div><div><dt>Sales</dt><dd>{rupees(m.sales)}</dd></div><div><dt>Delivery share</dt><dd>−{rupees(m.perOrder)}</dd></div><div className="sum"><dt>After our share</dt><dd>{m.net < 0 ? "−" : ""}{rupees(Math.abs(m.net))}</dd></div></dl></section></div>
    <div><section className="card"><div className="shead"><h2>Your shop fee</h2><span className={"pill " + FEE[f.state][1]}>{FEE[f.state][0]}</span></div><p>{rupees(RULES.storeFee)} a month. {f.ends ? `Paid until ${day(f.ends - 1)}.` : "Your first payment is due."}</p>{link && <div className="qrbox"><Qr text={link} label={`UPI code to pay ${rupees(RULES.storeFee)}`} /><small>Pay {b.payee}</small><p className="mute">Or pay your Corner Manager in cash. Your receipt shows below once they record it.</p></div>}{feesOf(id).filter((x) => !x.voided_at).map((x) => <div className="jobline" key={x.id}><span className="grow"><Link href={`/receipt/${x.id}`}><b>{receiptNo(x.id)}</b></Link><small>{day(x.starts)} to {day(x.ends - 1)}</small></span><b>{rupees(x.amount)}</b></div>)}</section></div></div>;
}
