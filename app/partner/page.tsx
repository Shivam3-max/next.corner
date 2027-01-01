import Link from "next/link";
import Logo from "@/components/Logo";
import Policies from "@/components/Policies";
import PartnerForm from "@/components/PartnerForm";
import { CATEGORIES } from "@/lib/catalog";
import { RULES, rupees } from "@/lib/config";
import { all } from "@/lib/db";
export const metadata = { title: "Bring your shop online" };
export default function Page() {
  const corners = all<{ id: number; name: string; city: string }>("SELECT id,name,city FROM corners ORDER BY status='soon' DESC,id");
  const spots = all<{ corner_id: number; cat: string; free: number }>("SELECT corner_id,cat,sum(store_id IS NULL) free FROM spots GROUP BY corner_id,cat");
  return <div className="partner"><header className="wrap"><Link href="/"><Logo /></Link><Link href="/login">Store sign in</Link></header><main className="wrap">
    <section className="phero"><div><h1>Your shop, delivering in minutes.</h1><p>Join about 15 neighbouring shops that share one Runner. You keep your customers, your prices and your name on every order.</p>
      <dl className="ways"><div><dt>One Spot for each need</dt><dd>We keep Spots limited, so shops in a Corner work together instead of undercutting each other.</dd></div><div><dt>{rupees(RULES.storeFee)} a month, flat</dt><dd>Nothing per order. We pay you daily, the full price of what you sell. GST extra.</dd></div><div><dt>No new machine</dt><dd>Take orders on the phone you already have.</dd></div></dl></div>
      <PartnerForm corners={corners} spots={spots} cats={CATEGORIES.map((c) => ({ key: c.key, name: c.name }))} /></section></main><footer className="foot"><div className="wrap"><Logo /><nav><Policies /></nav></div></footer></div>;
}
