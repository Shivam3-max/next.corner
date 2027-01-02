"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { quote } from "@/lib/actions";
import { RULES, rupees } from "@/lib/config";
import { TABS } from "@/lib/home";
import type { Product } from "@/lib/types";
import { useBag } from "./Bag";
import Policies from "./Policies";
import ProductCard, { AddButton } from "./Product";
import Pic from "./Pic";
import Gate from "./Gate";
import { appKind } from "@/lib/bridge";
import Icon from "./Icons";
import Logo from "./Logo";
import { Sheet, useDialog } from "./Sheet";
import { ThemeQuick } from "./Theme";

const HINTS = ["milk", "onions", "chips", "phone charger", "pain balm", "ice cream", "notebook", "printouts"];
type Heard = { results: { [i: number]: { [j: number]: { transcript: string } } } };
type Listener = { lang: string; onresult: (e: Heard) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };

function Search() {
  const sp = useSearchParams(), path = usePathname(), router = useRouter();
  const [q, setQ] = useState(sp.get("q") || ""), [hint, setHint] = useState(0), [voice, setVoice] = useState(false), [hearing, setHearing] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined), ear = useRef<Listener | null>(null);
  useEffect(() => { setQ(path === "/search" ? new URLSearchParams(location.search).get("q") || "" : ""); }, [path]);
  useEffect(() => { setVoice(!appKind() && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window)); const i = setInterval(() => setHint((h) => (h + 1) % HINTS.length), 2600); return () => clearInterval(i); }, []);
  const go = (v: string) => { const u = "/search?q=" + encodeURIComponent(v); if (path === "/search") router.replace(u); else router.push(u); };
  const listen = () => {
    if (hearing) { ear.current?.stop(); return; }
    const w = window as unknown as Record<string, new () => Listener>, r = new (w.SpeechRecognition ?? w.webkitSpeechRecognition)();
    r.lang = "en-IN"; r.onresult = (e) => { const v = e.results[0][0].transcript.replace(/[.?!]$/, ""); setQ(v); go(v); };
    r.onend = r.onerror = () => setHearing(false); ear.current = r; setHearing(true); r.start();
  };
  return (
    <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); clearTimeout(t.current); go(q.trim()); (document.activeElement as HTMLElement)?.blur(); }}>
      <Icon n="search" s={20} />
      <span className="sfield"><input type="search" value={q} aria-label="Search products" onFocus={() => { if (path !== "/search") router.push("/search"); }}
        onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(t.current); if (v.trim().length > 1) t.current = setTimeout(() => go(v.trim()), 280); }} />
        {!q && <span className="hint" aria-hidden="true">{hearing ? "Listening…" : <>Search <i key={hint}>“{HINTS[hint]}”</i></>}</span>}</span>
      {voice && <button type="button" className={"mic" + (hearing ? " on" : "")} onClick={listen} aria-label={hearing ? "Stop listening" : "Search by voice"}><Icon n="mic" s={20} /></button>}
    </form>
  );
}

function LocationDialog({ close }: { close: () => void }) {
  return <Sheet title="Change your Corner" close={close}><Gate onDone={close} autoFocus /></Sheet>;
}

function SmallThings() {
  const { bag } = useBag(), [items, setItems] = useState<Product[]>([]);
  useEffect(() => { let live = true; fetch("/feed?small=1").then((r) => (r.ok ? r.json() : { items: [] })).then((d) => live && setItems(d.items), () => {}); return () => { live = false; }; }, []);
  const left = items.filter((p) => !bag[p.id] && !p.options?.some((o) => bag[o.id]));
  return left.length > 2 ? <section className="small"><h3>Small things to add</h3><div className="row">{left.map((p) => <ProductCard key={p.id} p={p} />)}</div></section> : null;
}

function BagDrawer({ close, slot }: { close: () => void; slot: string }) {
  const { bag, subtotal, storeCount, count } = useBag();
  const items = Object.values(bag), groups = [...new Set(items.map((i) => i.p.store_name))];
  const [when, setWhen] = useState(slot), ids = JSON.stringify(Object.fromEntries(items.map((i) => [i.p.id, i.qty])));
  // A shop in the Bag may be shut, which moves the whole delivery.
  useEffect(() => { let on = true; quote(JSON.parse(ids)).then((q) => on && setWhen(q.slot?.label ?? slot), () => {}); return () => { on = false; }; }, [ids, slot]);
  const short = RULES.minBag - subtotal, saved = items.reduce((t, i) => t + (i.p.mrp - i.p.price) * i.qty, 0);
  return (
    <dialog className="drawer" {...useDialog(close)}><div className="drawerin">
      <div className="sheethead"><div><h2>Your Bag</h2>{count > 0 && <p className="mute">{storeCount === 1 ? "1 store" : `${storeCount} stores`}, one delivery · {when}</p>}</div><button className="x" onClick={close} aria-label="Close"><Icon n="close" /></button></div>
      {!count ? <div className="empty"><Icon n="bag" s={44} /><b>Your Bag is empty</b><p>Add things from any store in your Corner. They all arrive together.</p><button className="btn" onClick={close}>Start shopping</button></div> : <>
        <div className="bagscroll">
          {short > 0 && <div className="meter"><span>Add <b>{rupees(short)}</b> more to reach the {rupees(RULES.minBag)} minimum</span><i><u style={{ transform: `scaleX(${subtotal / RULES.minBag})` }} /></i></div>}
          {groups.map((g) => <section className="baggroup" key={g}><h3><Icon n="store" s={16} />{g}</h3>
            {items.filter((i) => i.p.store_name === g).map(({ p }) => (
              <div className="bagline" key={p.id}><span className="thumb"><Pic p={p} /></span>
                <span className="grow"><b>{p.name}</b><small>{p.unit} · {rupees(p.price)}</small></span><AddButton p={p} /></div>))}
          </section>)}
          <SmallThings />
        </div>
        <div className="bagfoot">
          <dl><div><dt>Items</dt><dd>{rupees(subtotal)}</dd></div><div><dt>Delivery</dt><dd>{rupees(RULES.deliveryFee)}</dd></div>{saved > 0 && <div className="saving"><dt>You save on MRP</dt><dd>{rupees(saved)}</dd></div>}</dl>
          {short > 0 ? <button className="btn wide" disabled>Add {rupees(short)} more to order</button>
            : <Link className="btn wide" href="/checkout" onClick={close}>Checkout · {rupees(subtotal + RULES.deliveryFee)}</Link>}
        </div></>}
    </div></dialog>
  );
}

function TabStrip({ tab, aisles, prints }: { tab: string; aisles: string[]; prints: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { const e = ref.current, a = e?.querySelector<HTMLElement>(".on"); if (e && a) e.scrollTo({ left: a.offsetLeft - e.clientWidth / 2 + a.offsetWidth / 2, behavior: "smooth" }); }, [tab]);
  return <nav className="strip" aria-label="Aisles" ref={ref}><div className="wrap">{TABS.filter((t) => aisles.includes(t.key) || t.key === tab).map((t) => <Link key={t.key} href={t.key === "all" ? "/" : "/?aisle=" + t.key} className={t.key === tab ? "on" : ""} aria-current={t.key === tab ? "page" : undefined}><Icon n={t.icon} s={23} />{t.label}</Link>)}{prints && <Link href="/print"><Icon n="print" s={23} />Print</Link>}</div></nav>;
}

function Header({ corner, slot, live, aisles, prints, openLoc }: { corner: string; slot: string; live: boolean; aisles: string[]; prints: boolean; openLoc: () => void }) {
  const { count, subtotal, setOpen } = useBag(), path = usePathname(), sp = useSearchParams();
  const home = path === "/", tab = TABS.find((t) => t.key === sp.get("aisle")) ?? TABS[0];
  const on = (h: string) => (path.startsWith(h) ? "on" : "");
  return <header className={"top" + (home ? " field" : "")} style={home ? ({ "--f": tab.color } as React.CSSProperties) : undefined}><div className="wrap topin">
    <Link href="/" aria-label="NextCorner home" className="brand"><Logo /></Link>
    <button className="loc" onClick={openLoc}><span>{live ? "Delivery in" : "Next delivery"}</span><strong>{slot}</strong><b>{corner}<Icon n="down" s={16} /></b></button>
    <Search />
    <nav className="topnav"><Link href="/stores" className={on("/stores")}><Icon n="store" />Stores</Link><Link href="/orders" className={on("/orders")}><Icon n="receipt" />Orders</Link></nav>
    <ThemeQuick /><Link className="round" href="/account" aria-label="Your account"><Icon n="user" /></Link>
    <button className={"bagbtn" + (count ? " full" : "")} onClick={() => setOpen(true)}><Icon n="bag" />{count ? <span>{count} {count === 1 ? "item" : "items"}<b>{rupees(subtotal)}</b></span> : "Bag"}</button>
  </div>{home && <TabStrip tab={tab.key} aisles={aisles} prints={prints} />}</header>;
}

function ToTop() {
  const [on, setOn] = useState(false);
  useEffect(() => { let last = 0; const f = () => { const y = scrollY; setOn(y > 1400 && y < last); last = y; }; addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  return on ? <button className="totop" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}><Icon n="up" s={17} />Back to top</button> : null;
}

export default function Shell({ corner, slot, live, demo, aisles, prints, children }: { corner: string; slot: string; live: boolean; demo: boolean; aisles: string[]; prints: boolean; children: React.ReactNode }) {
  const { bag, count, subtotal, open, setOpen, storeCount } = useBag();
  const [loc, setLoc] = useState(false), path = usePathname();
  const on = (h: string) => (h === "/" ? path === "/" : path.startsWith(h)) ? "on" : "", quiet = path === "/checkout";
  return (
    <>
      {demo && <p className="demostrip">Demo. Nothing is charged or delivered.</p>}
      <Suspense fallback={<header className="top"><div className="wrap topin" /></header>}><Header corner={corner} slot={slot} live={live} aisles={aisles} prints={prints} openLoc={() => setLoc(true)} /></Suspense>
      <main className="wrap page">{children}</main>
      <footer className="foot"><div className="wrap"><Logo /><p>Your corner shops, in minutes.</p><nav><Link href="/partner">Bring your shop online</Link><Link href="/stores">Stores in your Corner</Link><Policies /><Link href="/credits">Credits</Link><Link href="/login" className="staffin">Staff sign in</Link></nav></div></footer>
      <ToTop />
      <div className="dock">
        {count > 0 && !quiet && <button className="bagbar" onClick={() => setOpen(true)}><span className="stack">{Object.values(bag).slice(-3).map(({ p }) => <i key={p.id}><Pic p={p} /></i>)}</span><span><b>{count} {count === 1 ? "item" : "items"} · {rupees(subtotal)}</b><small>from {storeCount === 1 ? "1 store" : `${storeCount} stores`}</small></span><span>View Bag<Icon n="right" s={18} /></span></button>}
        <nav className="tabs" aria-label="Main">
          <Link href="/" className={on("/")}><Icon n="home" />Home</Link><Link href="/categories" className={on("/categor")}><Icon n="grid" />Categories</Link>
          <Link href="/stores" className={on("/stores")}><Icon n="store" />Stores</Link><Link href="/orders" className={on("/orders")}><Icon n="receipt" />Orders</Link>
        </nav>
      </div>
      {open && <BagDrawer slot={slot} close={() => setOpen(false)} />}
      {loc && <LocationDialog close={() => setLoc(false)} />}
    </>
  );
}
