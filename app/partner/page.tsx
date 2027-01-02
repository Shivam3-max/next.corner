import Link from "next/link";
import Logo from "@/components/Logo";
import Policies from "@/components/Policies";
import PartnerForm from "@/components/PartnerForm";
import { CATEGORIES } from "@/lib/catalog";
import { RULES, rupees } from "@/lib/config";
import { all } from "@/lib/db";
import { myCorner } from "@/lib/session";
export const metadata = { title: "Bring your shop online" };
export default async function Page() {
  const corners = all<{ id: number; name: string; city: string }>("SELECT id,name,city FROM corners WHERE demo=? ORDER BY status='soon' DESC,id", (await myCorner())?.demo ?? 0);
  return <div className="partner"><header className="wrap"><Link href="/"><Logo /></Link><Link href="/login">Store sign in</Link></header><main className="wrap">
    <section className="phero"><div><h1>Your shop, delivering in minutes.</h1><p>Join the neighbouring shops that deliver together. You keep your customers, your prices and your name on every order.</p>
      <dl className="ways"><div><dt>Set up at your own pace</dt><dd>Add your details, hours and products, pay the first month, then send your request. Shoppers see your shop after we approve it, and your paid month starts when your shop opens.</dd></div><div><dt>{rupees(RULES.storeFee)} a month, flat</dt><dd>Nothing per order. We pay you daily, the full price of what you sell. GST extra.</dd></div><div><dt>No new machine</dt><dd>Take orders on the phone you already have.</dd></div></dl></div>
      <PartnerForm corners={corners} cats={CATEGORIES.map((c) => ({ key: c.key, name: c.name }))} /></section></main><footer className="foot"><div className="wrap"><Logo /><nav><Policies /></nav></div></footer></div>;
}
