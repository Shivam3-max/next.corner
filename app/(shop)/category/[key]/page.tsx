import Link from "next/link";
import { notFound } from "next/navigation";
import Pic, { Duo } from "@/components/Pic";
import Sort from "@/components/Sort";
import ProductCard from "@/components/Product";
import { CATEGORIES } from "@/lib/catalog";
import { byCategory, onSale } from "@/lib/data";
import { needCorner } from "@/lib/session";
type P = { params: Promise<{ key: string }>; searchParams: Promise<{ sub?: string; sort?: string }> };
export async function generateMetadata({ params }: P) { const { key } = await params; return { title: CATEGORIES.find((c) => c.key === key)?.name }; }
export default async function Page({ params, searchParams }: P) {
  const { key } = await params, { sub, sort } = await searchParams, c = await needCorner();
  const cat = CATEGORIES.find((x) => x.key === key);
  if (!cat) notFound();
  const have = new Set(onSale(c.id).map((p) => p.cat)), all = byCategory(c.id, key), subs = [...new Set(all.map((p) => p.sub))];
  let items = sub ? all.filter((p) => p.sub === sub) : all;
  if (sort === "low") items = [...items].sort((a, b) => a.price - b.price);
  if (sort === "high") items = [...items].sort((a, b) => b.price - a.price);
  if (sort === "off") items = [...items].sort((a, b) => a.price / a.mrp - b.price / b.mrp);
  const link = (s?: string) => `/category/${key}` + (s || sort ? "?" + new URLSearchParams({ ...(s && { sub: s }), ...(sort && { sort }) }) : "");
  const tone = { "--c": cat.color } as React.CSSProperties;
  return (
    <>
      <nav className="chips" aria-label="Categories">{CATEGORIES.filter((k) => have.has(k.key) || k.key === key).map((k) => <Link key={k.key} href={`/category/${k.key}`} className={k.key === key ? "on" : ""}>{k.short}</Link>)}</nav>
      <div className="catpage" style={tone}>
        <aside aria-label="Filter"><Link href={link()} className={!sub ? "on" : ""}><span><Duo pics={cat.pics} /></span>All</Link>
          {subs.map((s) => <Link key={s} href={link(s)} className={s === sub ? "on" : ""}><span><Pic p={all.find((p) => p.sub === s)!} /></span>{s}</Link>)}</aside>
        <div><div className="shead"><h1>{sub || cat.name}<small>{items.length} {items.length === 1 ? "item" : "items"}</small></h1><Sort value={sort || ""} /></div>
          {items.length ? <div className="grid">{items.map((p, i) => <ProductCard key={p.id} p={p} eager={i < 6} />)}</div> : <p className="mute">Nothing here yet. The store is still adding products.</p>}</div>
      </div>
    </>
  );
}
