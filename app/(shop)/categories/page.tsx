import Link from "next/link";
import { Duo } from "@/components/Pic";
import Services from "@/components/Services";
import { CATEGORIES } from "@/lib/catalog";
import { onSale } from "@/lib/data";
import { blocks } from "@/lib/home";
import { servicesIn } from "@/lib/offers";
import { needCorner } from "@/lib/session";
export const metadata = { title: "Categories" };
export default async function Page() {
  const c = await needCorner(), all = blocks(onSale(c.id));
  return <><h1 className="h1">All categories</h1><Services list={servicesIn(c.id)} />{CATEGORIES.map((k) => { const l = all.filter((b) => b.cat === k.key); return l.length > 0 && <section key={k.key} id={k.key}><div className="shead"><h2>{k.name}</h2><Link href={`/category/${k.key}`}>See all</Link></div>
    <div className="tiles">{l.map((b) => <Link key={b.sub} href={b.href} className="tile" style={{ "--c": k.color } as React.CSSProperties}><Duo pics={b.items.filter((p) => p.art !== "box").slice(0, 2).map((p) => p.art)} /><b>{b.title}</b></Link>)}</div></section>; })}</>;
}
