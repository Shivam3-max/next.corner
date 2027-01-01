import Link from "next/link";
import Icon from "@/components/Icons";
import { ThemePicker } from "@/components/Theme";
import { get } from "@/lib/db";
import { DeleteMe, SignIn, SignOut } from "@/components/AccountForms";
import { phoneOf } from "@/lib/account";
import { otpRequired } from "@/lib/services";
import { needCorner, shopper } from "@/lib/session";
export const metadata = { title: "Your account" };
export default async function Page() {
  const c = await needCorner(), me = (await shopper()) ?? "";
  const last = get<{ name: string; phone: string; address: string }>("SELECT name,phone,address FROM orders WHERE customer=? ORDER BY id DESC LIMIT 1", me);
  const phone = phoneOf(me);
  const Row = ({ href, i, t, d }: { href: string; i: string; t: string; d: string }) => <Link className="arow" href={href}><Icon n={i} /><span><b>{t}</b><small>{d}</small></span><Icon n="right" s={18} /></Link>;
  return <div className="account"><h1 className="h1">{last ? `Hello, ${last.name.split(" ")[0]}` : "Your account"}</h1>
    <div className="quicks"><Link href="/orders"><Icon n="receipt" s={26} />Your orders</Link><Link href="/saved"><Icon n="heart" s={26} />Saved items</Link><Link href="/stores"><Icon n="store" s={26} />Your stores</Link></div>
    {phone ? <section className="card signed"><span><b>Signed in</b><small>+91 {phone}</small></span><SignOut /></section> : otpRequired() && <section className="card"><h2>Sign in</h2><SignIn /></section>}
    <section className="card"><h2>Appearance</h2><ThemePicker /></section>
    <section className="card"><h2>Delivery</h2><p>{c.name}, {c.city}</p>{last ? <p className="mute">Last address: {last.address}</p> : <p className="mute">We&apos;ll remember your name and address after your first order.</p>}</section>
    <section className="card arows"><Row href="/orders" i="swap" t="Easy Swap" d="Something wrong? Open the order within 24 hours" /><Row href="/stores" i="chat" t="Ask a store" d="Send a question from any store's page" /><Row href="/partner" i="store" t="Bring your shop online" d="Join the Corner as a store" /><Row href="/help/contact" i="phone" t="Help and contact" d="Reach us, and read our terms, privacy and refunds" /><Row href="/credits" i="leaf" t="Credits" d="The people behind our photos and place names" /></section>
    <section className="card"><h2>Your details</h2><DeleteMe /></section></div>;
}
