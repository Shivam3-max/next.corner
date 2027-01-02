import Link from "next/link";
import Act from "@/components/Act";
import { TakeFee } from "@/components/MoneyForms";
import Qr from "@/components/Qr";
import { cancelStoreFee } from "@/lib/actions";
import { RULES, rupees } from "@/lib/config";
import { all, get } from "@/lib/db";
import { FEE } from "@/lib/labels";
import { clock, closesAt, covers, day, feeSql, feeState, monthStart, receiptNo, type Fee } from "@/lib/money";
import { demoView, needStaff, sideSql } from "@/lib/session";
import { settings, upiLink } from "@/lib/settings";
export default async function Page() {
  await needStaff("admin");
  const d = await demoView(), s = settings(), link = d ? null : upiLink(s, RULES.storeFee, "NextCorner shop fee"), order = { closed: 0, over: 1, never: 2, soon: 3, waiting: 4, ok: 5 };
  const shops = all<{ id: number; name: string; phone: string | null; corner: string; ends: number | null; held: number }>(`SELECT s.id,s.name,s.phone,c.name corner,${feeSql("s.id")} FROM stores s JOIN corners c ON c.id=s.corner_id WHERE c.demo=${d} ORDER BY s.name`).map((x) => ({ ...x, f: feeState(x.ends, Date.now(), x.held) })).sort((a, b) => order[a.f.state] - order[b.f.state]);
  const list = all<Fee & { name: string }>("SELECT f.*,s.name FROM store_fees f JOIN stores s ON s.id=f.store_id WHERE " + sideSql("s.corner_id", d) + " ORDER BY abs(f.id) DESC LIMIT 40"), month = get<{ t: number }>("SELECT COALESCE(sum(amount),0) t FROM store_fees WHERE voided_at IS NULL AND created_at>=? AND store_id IN (SELECT id FROM stores WHERE " + sideSql("corner_id", d) + ")", monthStart())!.t;
  const n = (k: string) => shops.filter((x) => x.f.state === k).length;
  return <><div className="stats"><div><b>{rupees(month)}</b>collected this month</div><div><b>{n("ok") + n("soon") + n("waiting")}</b>shops paid up</div><div><b>{n("over") + n("closed")}</b>overdue, {n("closed")} closed</div><div><b>{n("never")}</b>not paid yet</div></div>
    <div className="feetop"><section><h1 className="h1">Shop fee, {rupees(RULES.storeFee)} a month</h1><p className="mute lead">Take cash, or let the shop scan the code. Record it only after the money is with you. A receipt is made each time. A new shop pays this before it sends its request for approval, and its month starts when you approve it and its Corner is open. A shop closes to new orders {RULES.feeGraceDays} days after its fee ends, and reopens as soon as you record its payment.</p><div className="tablewrap"><table><thead><tr><th>Shop</th><th>Fee</th><th>Record a payment</th></tr></thead><tbody>{shops.map((x) => <tr key={x.id}><td><Link href={`/admin/stores/${x.id}`}><b>{x.name}</b></Link><small>{x.corner}{x.phone ? `, ${x.phone}` : ""}</small></td><td><span className={"pill " + FEE[x.f.state][1]}>{FEE[x.f.state][0]}</span>{x.ends && x.f.state !== "waiting" && <small>{x.f.state === "over" ? `Closes ${day(closesAt(x.ends))}` : `${x.f.state === "closed" ? "Ended" : "Until"} ${day(x.ends - 1)}`}</small>}</td><td><TakeFee key={`${x.ends}-${x.held}`} id={x.id} /></td></tr>)}</tbody></table>{!shops.length && <p className="lane0">Shops show here as soon as they start setting up.</p>}</div></section>
      <aside className="card qrbox"><h2>{s.payee}</h2>{link ? <><Qr text={link} label={`UPI code to pay ${rupees(RULES.storeFee)} to ${s.payee}`} /><b>{rupees(RULES.storeFee)}</b><small>{s.upi}</small></> : <p className="mute">{d ? "No money moves in the demo. Record payments as cash." : <>Add your UPI ID in <Link href="/admin/settings">Settings</Link> and your scanner shows here.</>}</p>}</aside></div>
    <section><h1 className="h1">Receipts</h1>{list.length ? <div className="tablewrap"><table><thead><tr><th>Receipt</th><th>Shop</th><th>Amount</th><th>Covers</th><th></th></tr></thead><tbody>{list.map((f) => <tr key={f.id} className={f.voided_at ? "off" : ""}><td><Link href={`/receipt/${f.id}`}><b>{receiptNo(f.id)}</b></Link><small>{clock(f.created_at)}</small></td><td>{f.name}</td><td>{rupees(f.amount)}<small>{f.method === "cash" ? "Cash" : `Online, ${f.ref}`}</small></td><td>{covers(f)}</td><td>{f.voided_at ? "Cancelled" : <Act kind="ghost sm" confirm="Cancel this receipt?" run={cancelStoreFee.bind(null, f.id)}>Cancel</Act>}</td></tr>)}</tbody></table></div> : <p className="lane0">No fees recorded yet.</p>}</section></>;
}
