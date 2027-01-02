import Link from "next/link";
import Carousel from "@/components/Carousel";
import Feed from "@/components/Feed";
import Gate from "@/components/Gate";
import Icon from "@/components/Icons";
import Logo from "@/components/Logo";
import Policies from "@/components/Policies";
import { Duo, Scene } from "@/components/Pic";
import ProductCard from "@/components/Product";
import Services from "@/components/Services";
import StoreCard from "@/components/StoreCard";
import { CATEGORIES } from "@/lib/catalog";
import { rupees } from "@/lib/config";
import { boughtBefore, onSale, storesIn } from "@/lib/data";
import { BANNERS, BRANDS, GROUPS, TABS, blocks, inTab, type Banner, type Block, type Tab } from "@/lib/home";
import { servicesIn } from "@/lib/offers";
import { myCorner, shopper } from "@/lib/session";
import type { Corner, Product } from "@/lib/types";

function Welcome() {
  const fronts = ["grocery", "produce", "dairy", "health", "bakery", "electrical", "stationery", "gadgets"].map((k) => CATEGORIES.find((c) => c.key === k)!);
  return (
    <div className="welcome">
      <header className="wrap"><Logo /><nav><Link href="/partner">Bring your shop online</Link></nav></header>
      <main className="wrap hero">
        <div><h1>Your corner shops, in minutes.</h1><p>Groceries, first aid, bulbs or a phone charger. Fill one Bag from the shops near you, and one Runner brings it all.</p><Gate /></div>
        <div className="street" aria-hidden="true">{fronts.map((c) => <div className="shopfront" key={c.key} style={{ "--c": c.color } as React.CSSProperties}><i /><Duo pics={c.pics} /></div>)}</div>
      </main>
      <section className="wrap how">
        <div><b>Find your Corner</b><p>A Corner is all the shops close to your home, delivering together.</p></div>
        <div><b>Fill one Bag</b><p>Mix items from any of them. You see which shop each item comes from.</p></div>
        <div><b>Meet your Runner</b><p>One person collects everything and brings it to your door.</p></div>
      </section>
      <footer className="foot"><div className="wrap"><Logo /><nav><Policies /></nav></div></footer>
    </div>
  );
}

const offer = (b: Block) => (b.best >= 5 ? `Up to ${b.best}% off` : `From ${rupees(b.from)}`);
const Head = ({ title, href, more = "See all" }: { title: string; href?: string; more?: string }) => <div className="shead"><h2>{title}</h2>{href && <Link href={href}>{more}<Icon n="right" s={16} /></Link>}</div>;
const Rail = ({ title, href, items, tone }: { title: string; href?: string; items: Product[]; tone?: string }) => items.length < 3 ? null : <section className={tone ? "tone" : ""} style={tone ? ({ "--c": tone } as React.CSSProperties) : undefined}><Head title={title} href={href} /><Carousel className="row" label={title}>{items.slice(0, 14).map((p) => <ProductCard key={p.id} p={p} />)}</Carousel></section>;
const Poster = ({ b, wide, eager }: { b: Banner; wide?: boolean; eager?: boolean }) => <Link href={b.href} className={"poster" + (wide ? " wide" : "") + (b.ink ? " ink" : "")} style={{ "--b": b.bg } as React.CSSProperties}><span><strong>{b.title}</strong><small>{b.text}</small><em>{b.cta}</em></span><Scene pics={b.pics} eager={eager} /></Link>;

function Hero({ t, deals }: { t: Tab; deals: Block[] }) {
  return <section className="stage" style={{ "--f": t.color } as React.CSSProperties}><div className="wrap"><div className="stagetop"><div><h1>{t.title}</h1><p>{t.text}</p></div><Scene pics={t.pics} eager /></div>
    <div className="deals">{deals.map((b) => <Link key={b.sub} href={b.href}><em>{offer(b)}</em><Duo pics={b.items.slice(0, 2).map((p) => p.art)} /><b>{b.title}</b></Link>)}</div></div></section>;
}
/** Only promote what the Corner's shops can deliver right now. */
const ready = (items: Product[]) => { const have = new Set(items.map((p) => p.art)); return (pics: string[]) => pics.filter((x) => have.has(x)); };

async function Home({ c, aisle }: { c: Corner; aisle?: string }) {
  const t = TABS.find((x) => x.key === aisle) ?? TABS[0], items = onSale(c.id), can = ready(items), photo = (p: Product) => p.art !== "box" || !!p.photo;
  const mine = blocks(items.filter((p) => inTab(t, p) && photo(p))), pics = can(t.pics);
  // Never headline something no shop here has listed.
  const stage = pics.length ? { ...t, pics } : { ...t, pics: mine.slice(0, 3).map((b) => b.items[0].art), title: key0(t), text: "Everything here is from a shop in your Corner, ready to deliver." };
  const posters = BANNERS.map((b) => ({ ...b, pics: can(b.pics) })).filter((b) => b.pics.length >= 3);
  const best = [...mine].sort((a, b) => b.best - a.best), key = t.key;
  if (key !== "all") {
    const own = posters.filter((b) => b.tab === key), deals = best.slice(0, 5);
    return <><Hero t={stage} deals={deals} />
      {own.length > 0 && <section><Carousel className="posters" label="Offers">{own.map((b) => <Poster key={b.title} b={b} eager />)}</Carousel></section>}
      {mine.length > 1 && <section><Head title="Shop by aisle" /><div className="tiles">{mine.map((b) => <Tile key={b.cat + b.sub} label={b.title} href={b.href} pics={b.items.slice(0, 2).map((p) => p.art)} color={colorOf(b.cat)} />)}</div></section>}
      <Feed tab={key} key={key} /></>;
  }
  const find = (cat: string, sub: string) => mine.find((b) => b.cat === cat && b.sub === sub), again = boughtBefore(c.id, await shopper()), stores = storesIn(c.id);
  const veg = find("produce", "Vegetables"), fruit = find("produce", "Fruits"), one = (cat: string) => best.find((b) => b.cat === cat);
  const deals = [find("produce", "Vegetables"), one("dairy"), one("grocery"), one("beauty"), one("gadgets")].filter((b): b is Block => !!b);
  const rail = (title: string, cat: string, sub: string, tone?: string) => { const b = find(cat, sub); return b && <Rail title={title} href={b.href} items={b.items} tone={tone} />; };
  const pick = (title: string, pairs: [string, string][], href?: string) => <Rail title={title} href={href} items={mix(pairs.map(([a, b]) => find(a, b)?.items ?? []))} />;
  const [a, b, d, e] = [posters.slice(0, 8), posters[10], posters[9], posters[14]];
  return (
    <><Hero t={stage} deals={deals} />
      <Services list={servicesIn(c.id)} />
      <Rail title="Order again" href="/orders" items={again} />
      {veg && <section className="fresh"><Head title="Vegetables, picked for today" href={veg.href} /><Carousel className="row" label="Vegetables">{veg.items.map((p) => <ProductCard key={p.id} p={p} eager />)}</Carousel>{fruit && <><Head title="Fruit for the week" href={fruit.href} /><Carousel className="row" label="Fruit">{fruit.items.map((p) => <ProductCard key={p.id} p={p} />)}</Carousel></>}</section>}
      <Group g={GROUPS[0]} find={find} />
      <section><Carousel className="posters" label="Offers" auto>{a.map((x) => <Poster key={x.title} b={x} />)}</Carousel></section>
      {rail("Milk, before anything else", "dairy", "Milk")}
      <Group g={GROUPS[1]} find={find} />
      {pick("For the evening tea", [["grocery", "Tea & Coffee"], ["grocery", "Biscuits"], ["grocery", "Chips & Snacks"], ["bakery", "Cookies & Rusk"]], "/?aisle=snacks")}
      {b && <section><Poster b={b} wide /></section>}
      <section><Head title="Shops in your Corner" href="/stores" more={`See all ${stores.length}`} /><Carousel className="row stores" label="Shops">{stores.map((s) => <StoreCard key={s.id} s={s} />)}</Carousel></section>
      <Group g={GROUPS[2]} find={find} />
      {pick("Medicine cabinet basics", [["health", "Pain Relief"], ["health", "Cough & Cold"], ["health", "Digestion"], ["health", "Supports & Devices"]], "/?aisle=pharmacy")}
      {d && <section><Poster b={d} wide /></section>}
      <section><Head title="Brands you know" /><div className="brands">{BRANDS.filter((x) => can([x[2], x[3]]).length === 2).map(([name, bg, p1, p2]) => <Link key={name} href={"/search?q=" + encodeURIComponent(name.replace("'", ""))} style={{ "--b": bg } as React.CSSProperties}><Duo pics={[p1, p2]} /><b>{name}</b></Link>)}</div></section>
      {rail("Ice cream, still frozen", "dairy", "Ice Cream", "#e86a9a")}
      <Group g={GROUPS[3]} find={find} />
      {rail("Sound, sorted", "gadgets", "Audio")}
      {e && <section><Poster b={e} wide /></section>}
      <Feed tab="all" /></>
  );
}
const key0 = (t: Tab) => (t.key === "all" ? "Your corner shops, in minutes." : t.label);
const colorOf = (cat: string) => CATEGORIES.find((k) => k.key === cat)?.color ?? "#2b3ff2";
const mix = (l: Product[][]) => { const out: Product[] = []; for (let i = 0; i < 4; i++) for (const x of l) if (x[i]) out.push(x[i]); return out; };
const Tile = ({ label, href, pics, color }: { label: string; href: string; pics: string[]; color: string }) => <Link href={href} className="tile" style={{ "--c": color } as React.CSSProperties}><Duo pics={pics} /><b>{label}</b></Link>;
function Group({ g: [title, list], find }: { g: (typeof GROUPS)[number]; find: (c: string, s: string) => Block | undefined }) {
  const have = list.map(([label, cat, sub]) => ({ label, cat, b: find(cat, sub) })).filter((x) => x.b);
  return have.length < 2 ? null : <section><Head title={title} href="/categories" /><div className="tiles">{have.map(({ label, cat, b }) => <Tile key={label} label={label} href={b!.href} pics={b!.items.slice(0, 2).map((p) => p.art)} color={colorOf(cat)} />)}</div></section>;
}
export default async function Page({ searchParams }: { searchParams: Promise<{ aisle?: string }> }) { const c = await myCorner(); return c ? <Home c={c} aisle={(await searchParams).aisle} /> : <Welcome />; }
