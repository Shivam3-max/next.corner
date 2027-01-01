import Link from "next/link";
import { CATEGORIES } from "@/lib/catalog";
import type { Store } from "@/lib/types";
import { Duo } from "./Pic";
export default function StoreCard({ s, full }: { s: Store & { items: number }; full?: boolean }) {
  const k = CATEGORIES.find((x) => x.key === s.cat)!;
  return <Link href={`/stores/${s.slug}`} className="scard" style={{ "--c": s.color } as React.CSSProperties}><i className="awning" />{s.photo ? <img className="shopimg" src={`/photo/${s.photo}`} alt="" loading="lazy" /> : <span className="shopduo"><Duo pics={k.pics} /></span>}<b>{s.name}</b><small>{s.paused ? "Closed right now" : s.tagline}</small>{full && <em>{k.name} · {s.items} items</em>}</Link>;
}
