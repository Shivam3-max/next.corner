import Logo from "@/components/Logo";
import PrintButton from "@/components/PrintButton";
import { CATEGORIES } from "@/lib/catalog";
import { RULES, rupees } from "@/lib/config";
import "./pitch.css";
export const metadata = { title: "Pitch sheet for shops", robots: { index: false } };
const Line = ({ l, w = 1 }: { l: string; w?: number }) => <div className="ln" style={{ gridColumn: `span ${w}` }}><span>{l}</span></div>;
/** Prices come from lib/config.ts, so the printed sheet always matches the website. */
export default function Page() {
  const cost = (n: number) => RULES.storeFee + n * RULES.storePerOrder;
  return <div className="sheets light"><div className="noprint"><PrintButton /></div>
    <section className="sheet one"><i className="canopy" /><header><Logo /><span>For neighbourhood shops</span></header>
      <h1>Your shop, delivering in minutes.</h1>
      <p className="lead">About 15 shops in your sector share one delivery person. Shoppers order from all of you in one app, at your own prices.</p>
      <div className="cols"><div><h2>What you get</h2><ul><li><b>Your own store page</b> with your name, photos and prices</li><li><b>Orders on your phone</b>, with a sound for each new one</li><li><b>One shared Runner</b> who collects from your counter</li><li><b>Limited Spots</b> for each kind of shop, so you aren&apos;t one of fifty</li></ul></div>
        <div><h2>How an order works</h2><ol><li>A shopper nearby orders from your store.</li><li>It shows on your phone. You accept and pack.</li><li>The Runner collects and delivers.</li><li>The shopper gives a code, so you know it arrived.</li></ol></div></div>
      <div className="price"><div><b>{rupees(RULES.storeFee)}</b><span>a month</span></div><i>+</i><div><b>{rupees(RULES.storePerOrder)}</b><span>for each order delivered</span></div><p>GST extra. You set your own prices, up to the MRP.</p></div>
      <table><thead><tr><th>Orders in a month</th><th>You pay us</th><th>That is, per order</th></tr></thead><tbody>{[30, 100, 300].map((n) => <tr key={n}><td>{n}</td><td>{rupees(cost(n))}</td><td>about {rupees(Math.round(cost(n) / n))}</td></tr>)}</tbody></table>
      <div className="cols qa"><div><h3>Do I need a computer?</h3><p>No. Your phone is enough.</p><h3>Who adds my products?</h3><p>We help you. Start with your 100 fastest sellers.</p><h3>How do I get my money?</h3><p>Shoppers pay NextCorner once for the whole order. We pay you your part, and you see every rupee on your phone.</p></div><div><h3>What if something runs out?</h3><p>Switch it off in one tap. If it was already ordered, the bill drops by itself.</p><h3>What does the shopper pay?</h3><p>{rupees(RULES.deliveryFee)} delivery, or free from {rupees(RULES.freeDeliveryFrom)}.</p></div></div>
      <footer><b>Talk to your Corner Manager</b><div className="grid3"><Line l="Name" /><Line l="Mobile" /><Line l="Visit again on" /></div></footer></section>
    <section className="sheet two"><header><Logo /><span>Shop joining form</span></header>
      <h2>Your shop</h2><div className="grid2"><Line l="Shop name" /><Line l="Owner name" /><Line l="Mobile (gets the orders)" /><Line l="Second mobile" /><Line l="Shop number and street" w={2} /><Line l="Sector and pin code" /><Line l="Date" /></div>
      <h2>What you sell <small>tick one main group</small></h2><div className="ticks">{CATEGORIES.map((c) => <span key={c.key}><i />{c.name}</span>)}</div>
      <h2>When you are open</h2><div className="grid3"><Line l="Opens at" /><Line l="Closes at" /><Line l="Weekly off" /></div>
      <h2>Licence numbers <small>only the ones that apply to you</small></h2><div className="grid3"><Line l="GSTIN" /><Line l="FSSAI (food)" /><Line l="Drug licence (pharmacy)" /></div>
      <h2>Ready to go live</h2><div className="checks">{["Shop front photo taken", "Product sheet filled: name, size, MRP, price", "Photos of the top 20 products taken", "One person chosen to accept orders", "Store login tested on that person's phone", "Test order accepted, packed and collected"].map((t) => <span key={t}><i />{t}</span>)}</div>
      <p className="note">Please don&apos;t write bank details, passwords or codes on this form. This form is a request to join. It is not a contract, and your Spot is confirmed only after your Corner Manager approves it.</p>
      <div className="grid2 sign"><Line l="Owner signature" /><Line l="Corner Manager signature" /></div></section></div>;
}
