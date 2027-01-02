import Link from "next/link";
import { notFound } from "next/navigation";
import Act from "@/components/Act";
import PrintPrices from "@/components/PrintPrices";
import { Give, NoteForm } from "@/components/FieldForms";
import { ResetPass } from "@/components/Growth";
import HoursForm from "@/components/HoursForm";
import { Listing } from "@/components/Listing";
import { TakeFee } from "@/components/MoneyForms";
import { PayToForm } from "@/components/PayoutForms";
import Qr from "@/components/Qr";
import { StoreSpot } from "@/components/SavedSpots";
import Setup, { DetailsForm } from "@/components/Setup";
import ShopProducts from "@/components/ShopProducts";
import { RULES, rupees } from "@/lib/config";
import { all, get } from "@/lib/db";
import { spot } from "@/lib/geo";
import { FEE } from "@/lib/labels";
import { clock, covers, feeOf, feesOf, payoutsDue, payTo, payToShort, receiptNo } from "@/lib/money";
import { letPrint } from "@/lib/actions";
import { printState } from "@/lib/prints";
import { shopHealth, span } from "@/lib/reports";
import { mapConf } from "@/lib/services";
import { editsPayTo, editsShop, needTeam, opensShop, takesFee } from "@/lib/session";
import { settings, upiLink } from "@/lib/settings";
import { shopStates } from "@/lib/shops";
export const metadata = { title: "Shop" };
/** Everything about one shop on one page. Each part shows only to people whose job needs it. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await needTeam("shops", "approve", "onboard", "fees", "money", "reports"), id = Number((await params).id) || 0, s = id > 0 ? shopStates(id)[0] : undefined;
  const office = !!s && (me.can("fees") || me.can("money") || me.can("reports")) && (me.owner || (!s.demo && me.inCorner(s.corner_id)));
  if (!s || !(opensShop(me, s) || office)) notFound();
  const at = get<{ lng: number | null; clat: number; clng: number }>("SELECT s.lng,c.lat clat,c.lng clng FROM stores s JOIN corners c ON c.id=s.corner_id WHERE s.id=?", id)!, edit = editsShop(me, s), fee = feeOf(id), takes = takesFee(me, s), h = shopHealth(new Set([s.corner_id]), span(30)).find((x) => x.id === id), due = payoutsDue(id)[0], saved = payToShort(payTo(id));
  const print = printState(id), notes = all<{ id: number; who: string; body: string; at: number }>("SELECT * FROM notes WHERE store_id=? ORDER BY id DESC LIMIT 30", id), past = all<{ id: number; who: string; what: string; at: number }>("SELECT * FROM activity WHERE store_id=? ORDER BY id DESC LIMIT 30", id), people = me.can("approve") ? all<{ id: number; name: string }>("SELECT id,name FROM staff WHERE job IS NOT NULL AND off=0 AND perms LIKE '%\"onboard\"%' ORDER BY name") : [], b = settings(), link = s.demo ? null : upiLink(b, RULES.storeFee, "Shop fee " + s.name.slice(0, 30)), paid = fee.state === "ok" || fee.state === "waiting";
  const details = { name: s.name, owner: s.owner ?? "", phone: s.phone ?? "", address: s.address ?? "" }, hours = { opens: s.opens, closes: s.closes, off_days: s.off_days };
  return <><p className="crumb">{me.can("shops") || me.can("approve") ? <Link href="/admin/growth">Shops and Corners</Link> : me.can("onboard") ? <Link href="/admin/my">My day</Link> : <Link href={me.can("fees") ? "/admin/fees" : "/admin/reports"}>Back</Link>}</p><div className="shead"><h1>{s.name}</h1>{s.staff && (me.can("logins") || (me.can("onboard") && s.created_by === me.id)) && <ResetPass id={s.staff} name={s.name} />}</div><Listing id={id} may={me.can("approve")} />
    {s.listed === 1 && <div className="stats"><div><b>{rupees(h?.sales ?? 0)}</b>sales in 30 days</div><div><b>{h?.orders ?? 0}</b>orders</div><div><b>{h?.score ?? "–"}</b>{h?.score == null ? "score after 5 orders" : `score, ${h.word.toLowerCase()}`}</div>{me.can("money") && <div><b>{rupees(due?.sales ?? 0)}</b>to pay this shop</div>}</div>}
    {!s.listed && edit && <Setup key={s.left[0]?.key ?? "ready"} storeId={id} steps={s.steps} items={s.items} sent={s.waiting} note={s.review_note} details={details} hours={hours} openFirst={s.left[0]?.key ?? ""} links={{ products: `/admin/stores/${id}/add`, fee: "#fee" }} />}
    {edit && <StoreSpot id={id} at={spot(s.lat, at.lng)} near={{ lat: at.clat, lng: at.clng }} conf={mapConf()} />}
    <div className="split"><section className="card" id="fee"><div className="shead"><h2>Shop fee, {rupees(RULES.storeFee)} a month</h2><span className={"pill " + FEE[fee.state][1]}>{FEE[fee.state][0]}</span></div>{takes && <>{!paid && link && <div className="qrbox"><Qr text={link} label={`UPI code to pay ${rupees(RULES.storeFee)}`} /><small>The shopkeeper scans this. Record it after you see the money go through.</small></div>}<TakeFee key={`${s.ends}-${s.held}`} id={id} />{me.job && !me.can("money") && <p className="mute">Cash you record here stays on your name until the office takes it in.</p>}</>}{(takes || me.can("money")) && feesOf(id).map((f) => <div className={"jobline" + (f.voided_at ? " off" : "")} key={f.id}><span className="grow"><Link href={`/receipt/${f.id}`}><b>{receiptNo(f.id)}</b></Link><small>{f.voided_at ? "Cancelled" : covers(f)}</small></span>{rupees(f.amount)}</div>)}</section>
      <div>{editsPayTo(me, s) ? <PayToForm storeId={id} saved={saved} /> : <section className="card"><h2>Where we send the money</h2><p className="mute">{saved ? "Saved. Only the shop or Accounts can change it." : "Not added yet. The shop adds it under Earnings."}</p></section>}
      <section className="card"><h2>Team notes</h2><p className="mute">The shop never sees these.</p>{opensShop(me, s) && <NoteForm id={id} />}{notes.map((n) => <div className="jobline" key={n.id}><span className="grow">{n.body}<small>{n.who}, {clock(n.at)}</small></span></div>)}</section></div></div>
    {people.length > 0 && !s.demo && <section className="card"><Give kind="shop" id={id} now={s.created_by} people={people} /></section>}
    {s.listed === 1 && me.can("shops") && <><DetailsForm storeId={id} now={details} /></>}{s.listed === 1 && edit && <HoursForm storeId={id} now={hours} />}
    {(print.may || me.can("approve")) && <section className="card"><div className="shead"><h2>Printing service</h2><span className={"pill" + (print.may && print.rates && !print.off ? " delivered" : "")}>{!print.may ? "Off" : !print.rates ? "Needs prices" : print.off ? "Paused" : "On"}</span></div><p className="mute">{print.may ? "Shoppers in this Corner can send files here to print." : "Switch this on only for a shop with a working printer. Shoppers send files and this shop prints them."} Nobody in the office can open those files.</p>{me.can("approve") && <Act kind={print.may ? "ghost sm" : "sm"} confirm={print.may ? "Stop print orders here?" : undefined} run={letPrint.bind(null, id, !print.may)}>{print.may ? "Switch printing off" : "Let this shop print"}</Act>}</section>}
    {print.may && edit && <PrintPrices key={print.rates ? "set" : "new"} storeId={id} now={print.rates} off={print.off} />}
    {edit && <ShopProducts storeId={id} title="Products" addHref={`/admin/stores/${id}/add`} />}
    {past.length > 0 && <details className="card"><summary><b>What the team did here</b></summary>{past.map((a) => <div className="jobline" key={a.id}><span className="grow">{a.what}<small>{a.who}, {clock(a.at)}</small></span></div>)}</details>}</>;
}
