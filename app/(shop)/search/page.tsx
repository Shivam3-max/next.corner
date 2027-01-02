import { headers } from "next/headers";
import Link from "next/link";
import { after } from "next/server";
import { Duo } from "@/components/Pic";
import ProductCard from "@/components/Product";
import { CATEGORIES } from "@/lib/catalog";
import { onSale, search } from "@/lib/data";
import { BRANDS } from "@/lib/home";
import { countSearch } from "@/lib/reports";
import { needCorner } from "@/lib/session";
export const metadata = { title: "Search" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = String((await searchParams).q || "").slice(0, 60), c = await needCorner(), r = search(c.id, q), early = (await headers()).has("next-router-prefetch");
  // Only the words are counted, never who typed them.
  if (q && !early) after(() => countSearch(c.id, q, r.length));
  if (r.length) return <><h1 className="h1">Results for “{q}”</h1><div className="grid">{r.map((p, i) => <ProductCard key={p.id} p={p} eager={i < 8} />)}</div></>;
  const have = new Set(onSale(c.id).map((p) => p.art));
  return <><h1 className="h1">{q ? `Nothing found for “${q}”` : "What do you need?"}</h1>{q && <p className="mute lead">Try a simpler word, or start from one of these.</p>}
    <section><h2 className="h2">Brands</h2><div className="brands">{BRANDS.filter((b) => have.has(b[2]) && have.has(b[3])).map(([n, bg, a, b]) => <Link key={n} href={"/search?q=" + encodeURIComponent(n.replace("'", ""))} style={{ "--b": bg } as React.CSSProperties}><Duo pics={[a, b]} /><b>{n}</b></Link>)}</div></section>
    <section><h2 className="h2">Categories</h2><div className="tiles">{CATEGORIES.map((k) => <Link key={k.key} href={`/category/${k.key}`} className="tile" style={{ "--c": k.color } as React.CSSProperties}><Duo pics={k.pics} /><b>{k.name}</b></Link>)}</div></section></>;
}
