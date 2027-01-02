import Link from "next/link";
import { notFound } from "next/navigation";
import Carousel from "@/components/Carousel";
import Pic from "@/components/Pic";
import Icon from "@/components/Icons";
import ProductCard, { AddButton } from "@/components/Product";
import { SaveButton } from "@/components/Saved";
import ShareButton from "@/components/ShareButton";
import { rupees } from "@/lib/config";
import { orderBefore, slotFor } from "@/lib/hours";
import { CATEGORIES, MASTER } from "@/lib/catalog";
import { byCategory, byStore, product } from "@/lib/data";
import { needCorner } from "@/lib/session";
type P = { params: Promise<{ id: string }> };
const find = async (params: P["params"]) => { const c = await needCorner(); return { c, p: product(c.id, Number((await params).id) || 0) }; };
export async function generateMetadata({ params }: P) { return { title: (await find(params)).p?.name }; }
export default async function Page({ params }: P) {
  const { c, p } = await find(params);
  if (!p) notFound();
  const off = p.paused ? "Store closed" : !p.in_stock ? "Sold out" : undefined, cat = CATEGORIES.find((k) => k.key === p.cat)!, brand = MASTER.find((m) => m.id === p.master_id)?.brand;
  const all = byCategory(c.id, p.cat), own = byStore(p.store_id), sizes = own.find((x) => x.options?.some((o) => o.id === p.id))?.options;
  const notMe = (x: typeof p) => x.id !== p.id && !x.options?.some((o) => o.id === p.id);
  const like = all.filter((x) => x.sub === p.sub && notMe(x)).slice(0, 14), more = own.filter((x) => x.sub !== p.sub && notMe(x)).slice(0, 14);
  return (
    <><nav className="crumb"><Link href="/">Home</Link><Icon n="right" s={14} /><Link href={`/category/${p.cat}`}>{cat.name}</Link><Icon n="right" s={14} /><Link href={`/category/${p.cat}?sub=${encodeURIComponent(p.sub)}`}>{p.sub}</Link></nav>
      <div className="item"><div className="itemart" style={{ "--c": cat.color } as React.CSSProperties}><Pic p={p} eager /><span className="itemacts"><SaveButton id={p.id} name={p.name} /><ShareButton title={p.name} /></span></div>
        <div>{brand && <Link className="brandline" href={"/search?q=" + encodeURIComponent(brand.replace("'", ""))}>{brand}</Link>}<h1>{p.name}</h1><p className="mute">{p.unit}</p>
          {sizes && <div className="sizepick" role="group" aria-label="Sizes">{sizes.map((o) => <Link key={o.id} href={`/item/${o.id}`} replace scroll={false} className={o.id === p.id ? "on" : ""} aria-current={o.id === p.id}><b>{o.unit}</b>{rupees(o.price)}</Link>)}</div>}
          <div className="buybar"><p className="bigprice"><b>{rupees(p.price)}</b>{p.mrp > p.price && <><s>MRP {rupees(p.mrp)}</s><em>Save {rupees(p.mrp - p.price)}</em></>}</p><AddButton p={p} off={off} big /></div>
          <Link className="soldby" href={`/stores/${p.store_slug}`}><Icon n="store" /><span><small>Sold by</small><b>{p.store_name}</b></span><Icon n="right" s={18} /></Link>
          <ul className="facts"><li><Icon n="bolt" s={18} />Delivery: {slotFor([p])?.label}</li>{(p.later ?? orderBefore(p)) && <li><Icon n="store" s={18} />{p.store_name}: {p.later ?? orderBefore(p)}</li>}<li><Icon n="swap" s={18} />Easy Swap within 24 hours if something&apos;s wrong</li><li><Icon n="chat" s={18} />Not sure? Ask the store from its page</li></ul>
          <p className="mute tiny">{p.cat === "produce" ? "Photo shows the type of produce. Size and colour vary with the day's stock." : "Packs can change. Check the label before use."}</p></div></div>
      {like.length > 0 && <section><div className="shead"><h2>More like this</h2><Link href={`/category/${p.cat}?sub=${encodeURIComponent(p.sub)}`}>See all<Icon n="right" s={16} /></Link></div><Carousel className="row" label="More like this">{like.map((x) => <ProductCard key={x.id} p={x} />)}</Carousel></section>}
      {more.length > 0 && <section><div className="shead"><h2>Also at {p.store_name}</h2><Link href={`/stores/${p.store_slug}`}>See all<Icon n="right" s={16} /></Link></div><Carousel className="row" label={`Also at ${p.store_name}`}>{more.map((x) => <ProductCard key={x.id} p={x} />)}</Carousel></section>}</>
  );
}
