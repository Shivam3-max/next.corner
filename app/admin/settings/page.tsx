import Link from "next/link";
import Icon from "@/components/Icons";
import { SettingsForm } from "@/components/MoneyForms";
import Qr from "@/components/Qr";
import { readyList } from "@/lib/ready-check";
import { services } from "@/lib/services";
import { needStaff } from "@/lib/session";
import { settings, upiLink } from "@/lib/settings";
export default async function Page() {
  await needStaff("admin");
  const s = settings(), list = readyList(), left = list.filter((x) => x.must && !x.ok).length, link = upiLink(s, 1, "NextCorner test");
  return <><div className="split"><section><h1 className="h1">Business details</h1><SettingsForm now={s} /></section>
    <section><h1 className="h1">Ready to go live?</h1><div className="card"><p className="mute">{left ? `${left} must be done before real shoppers.` : "Everything needed is done."}</p>{list.map((x) => <div className={"jobline ready" + (x.ok ? " yes" : "")} key={x.t}>{x.ok ? <Icon n="check" s={18} /> : <i />}<span className="grow">{x.t}{!x.must && " (can wait)"}{!x.ok && <small>{x.d}</small>}</span></div>)}</div>{link && <div className="card qrbox"><h2>Test your scanner</h2><Qr text={link} label="UPI code to pay one rupee" /><small>Scan and pay ₹1. Check that the name is right and the money arrives.</small></div>}</section></div>
    <section><h1 className="h1">Outside services</h1><p className="mute lead">Each one switches on when its key is added to the server settings. Never paste keys on this page or in a chat.</p><div className="storegrid svc">{services().map((x) => <article className="card" key={x.key}><div className="shead"><h2>{x.name}</h2><span className={"pill " + (x.ready ? "delivered" : "new")}>{x.ready ? "Key added" : "Not connected"}</span></div><p>{x.does}</p>{!x.ready && <p className="mute">{x.demo}.</p>}</article>)}</div><p className="mute">Shoppers can read your <Link href="/help/terms">terms</Link>, <Link href="/help/privacy">privacy</Link>, <Link href="/help/refunds">refunds</Link> and <Link href="/help/contact">contact</Link> pages.</p></section></>;
}
