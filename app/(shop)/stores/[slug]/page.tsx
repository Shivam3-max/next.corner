import Link from "next/link";
import { notFound } from "next/navigation";
import Ask from "@/components/Ask";
import { Duo } from "@/components/Pic";
import ProductCard from "@/components/Product";
import { deliverySlot, hoursText, orderBefore } from "@/lib/hours";
import { CATEGORIES } from "@/lib/catalog";
import { byStore, storesIn } from "@/lib/data";
import { all } from "@/lib/db";
import { needCorner, shopper } from "@/lib/session";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ sub?: string }> };
export default async function Page({ params, searchParams }: P) {
  const { slug } = await params, { sub } = await searchParams, c = await needCorner();
  const s = storesIn(c.id).find((x) => x.slug === slug);
  if (!s) notFound();
  const items = byStore(s.id), k = CATEGORIES.find((x) => x.key === s.cat)!, subs = [...new Set(items.map((p) => p.sub))], shown = subs.filter((x) => !sub || x === sub);
  const mine = all<{ id: number; body: string; reply: string | null }>("SELECT id,body,reply FROM questions WHERE store_id=? AND customer=? ORDER BY id DESC LIMIT 5", s.id, (await shopper()) ?? "");
  return (
    <><section className="storehead" style={{ "--c": s.color } as React.CSSProperties}><i className="awning" />{s.photo ? <img className="shopimg" src={`/photo/${s.photo}`} alt={`${s.name} shop front`} /> : <span className="shopduo"><Duo pics={k.pics} /></span>}<div><h1>{s.name}</h1><p>{s.tagline}</p><small>{k.name} · {s.paused ? "Closed right now" : s.later ?? (deliverySlot().live ? orderBefore(s) ?? "Open now" : `Next delivery: ${deliverySlot().label}`)}</small><small>{hoursText(s)}</small></div><Ask storeId={s.id} name={s.name} mine={mine} /></section>
      {subs.length > 1 && <nav className="chips" aria-label="Shelves"><Link href={`/stores/${slug}`} className={sub ? "" : "on"} scroll={false}>Everything</Link>{subs.map((x) => <Link key={x} href={`/stores/${slug}?sub=${encodeURIComponent(x)}`} className={x === sub ? "on" : ""} scroll={false}>{x}</Link>)}</nav>}
      {shown.map((x) => <section key={x}><h2 className="h2">{x}</h2><div className="grid">{items.filter((p) => p.sub === x).map((p) => <ProductCard key={p.id} p={p} />)}</div></section>)}{!items.length && <p className="mute">This store is still adding its products.</p>}</>
  );
}
