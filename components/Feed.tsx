"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Block } from "@/lib/home";
import Icon from "./Icons";
import ProductCard from "./Product";
type Page = { blocks: Block[]; next: number | null };
/** Keeps loading shelves as the shopper scrolls, until every shelf has been shown. */
export default function Feed({ tab }: { tab: string }) {
  const [list, setList] = useState<Block[]>([]), [next, setNext] = useState<number | null>(0), [err, setErr] = useState(false);
  const end = useRef<HTMLDivElement>(null), busy = useRef(false);
  const load = useCallback(async () => {
    if (busy.current || next === null) return;
    busy.current = true; setErr(false);
    try { const r = await fetch(`/feed?tab=${tab}&page=${next}`); if (!r.ok) throw 0; const p: Page = await r.json(); setList((l) => [...l, ...p.blocks]); setNext(p.next); }
    catch { setErr(true); }
    busy.current = false;
  }, [next, tab]);
  useEffect(() => {
    if (!end.current || next === null || err) return;
    const o = new IntersectionObserver((e) => e[0].isIntersecting && load(), { rootMargin: "900px" });
    o.observe(end.current); return () => o.disconnect();
  }, [load, next, err]);
  return <section className="feed"><h2 className="feedtitle">{tab === "all" ? "Keep looking around" : "Everything in this aisle"}</h2>
    {list.map((b) => <div key={b.cat + b.sub}><div className="shead"><h3>{b.title}</h3><Link href={b.href}>See all<Icon n="right" s={16} /></Link></div><div className="grid three">{b.items.map((p) => <ProductCard key={p.id} p={p} />)}</div></div>)}
    <div ref={end}>{err ? <p className="feedend">We couldn&apos;t load more. <button className="linkbtn" onClick={load}>Try again</button></p> : next !== null ? <div className="grid three" aria-hidden="true">{[1, 2, 3, 4, 5, 6].map((i) => <div className="skel" key={i}><i /><u /><u /></div>)}</div> : <p className="feedend">That&apos;s every shelf in your Corner. <button className="linkbtn" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}>Back to top</button></p>}</div></section>;
}
