import Link from "next/link";
import PayOnline from "@/components/PayOnline";
import Qr from "@/components/Qr";
import { PayToForm } from "@/components/PayoutForms";
import { RULES, rupees } from "@/lib/config";
import { finishFee, startFee } from "@/lib/actions";
import { all, get } from "@/lib/db";
import { FEE } from "@/lib/labels";
import { clock, closesAt, covers, day, feeOf, feesOf, ordersIn, payoutsDue, payTo, payToShort, receiptNo, storeMonth } from "@/lib/money";
import { isDemoShop } from "@/lib/demo";
import { razorpayOn } from "@/lib/services";
import { needStaff } from "@/lib/session";
import { settings, upiLink } from "@/lib/settings";
export default async function Page() {
  const s = await needStaff("store"), id = s.ref_id, m = storeMonth(null, id)[0], due = payoutsDue(id)[0], f = feeOf(id), paidUp = f.state === "ok" || f.state === "waiting", b = settings();
  const shop = get<{ name: string; phone: string | null }>("SELECT name,phone FROM stores WHERE id=?", id)!, demo = isDemoShop(id), online = razorpayOn() && !paidUp && !demo, link = paidUp || online || demo ? null : upiLink(b, RULES.storeFee, "Shop fee " + shop.name.slice(0, 30));
  const paid = all<{ id: number; amount: number; orders: number; method: string; ref: string; created_at: number }>("SELECT * FROM payouts WHERE store_id=? AND voided_at IS NULL ORDER BY id DESC LIMIT 20", id);
  const list = (rows: ReturnType<typeof ordersIn>) => rows.map((o) => <div className="jobline" key={o.code}><span className="grow">{o.code}<small>{clock(o.at)}</small></span><b>{rupees(o.amount)}</b></div>);
  return <div className="split"><div><section className="card bill"><h2>Coming to you next</h2>{due ? <dl><div><dt>{due.orders} delivered order{due.orders === 1 ? "" : "s"}</dt><dd>{rupees(due.sales)}</dd></div><div className="sum"><dt>We pay you</dt><dd>{rupees(due.sales)}</dd></div></dl> : <p className="mute">You are fully paid. New orders add up here once delivered.</p>}<p className="mute">Shoppers pay NextCorner once for the whole Bag. We pay you every day, the full price of your delivered items, and take nothing per order.</p>{due && <details><summary>See these orders</summary>{list(ordersIn(id, null))}</details>}</section>
      <PayToForm storeId={id} saved={payToShort(payTo(id))} />
      <section className="card"><h2>Payments we sent you</h2>{paid.map((p) => <details key={p.id}><summary className="jobline"><span className="grow"><b>{rupees(p.amount)}</b><small>{clock(p.created_at)} · {p.orders} order{p.orders === 1 ? "" : "s"}</small></span><small>{p.method === "cash" ? "Cash" : `Ref ${p.ref}`}</small></summary>{list(ordersIn(id, p.id))}</details>)}{!paid.length && <p className="mute">Nothing yet.</p>}</section>
      <section className="card bill"><h2>This month so far</h2><dl><div><dt>Delivered orders</dt><dd>{m.orders}</dd></div><div><dt>Sales</dt><dd>{rupees(m.sales)}</dd></div></dl></section></div>
    <div><section className="card" id="fee"><div className="shead"><h2>Your shop fee</h2><span className={"pill " + FEE[f.state][1]}>{FEE[f.state][0]}</span></div><p>{rupees(RULES.storeFee)} a month, flat. {f.state === "waiting" ? "Your month is paid. It starts on the day your shop opens to shoppers, so you lose no days." : f.ends ? f.state === "closed" ? `It ended on ${day(f.ends - 1)}, so your shop is closed to new orders. Pay to reopen it.` : f.state === "over" ? `It ended on ${day(f.ends - 1)}. Pay before ${day(closesAt(f.ends))} or your shop closes to new orders.` : `Paid until ${day(f.ends - 1)}.` : "Pay the first month, then send your request on the Orders tab. The month starts on the day your shop opens to shoppers."}</p>{demo && !paidUp && <p className="note">Demo shop. Record this payment by hand under Shop fees in Admin.</p>}{online && <div className="qrbox"><PayOnline about="Monthly shop fee" name={shop.name} phone={shop.phone} label={`Pay ${rupees(RULES.storeFee)} online`} start={startFee} finish={finishFee} failed="Online payment didn't open. Please try again, or pay your Corner Manager." /><p className="mute">UPI, card or net banking. Your receipt appears by itself.</p></div>}{link && <div className="qrbox"><Qr text={link} label={`UPI code to pay ${rupees(RULES.storeFee)}`} /><small>Pay {b.payee}</small><p className="mute">Or pay your Corner Manager in cash. Your receipt shows below once they record it.</p></div>}{feesOf(id).filter((x) => !x.voided_at).map((x) => <div className="jobline" key={x.id}><span className="grow"><Link href={`/receipt/${x.id}`}><b>{receiptNo(x.id)}</b></Link><small>{covers(x)}</small></span><b>{rupees(x.amount)}</b></div>)}</section></div></div>;
}
