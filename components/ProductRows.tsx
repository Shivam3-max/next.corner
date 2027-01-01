"use client";
import Link from "next/link";
import { useDeferredValue, useState, useTransition } from "react";
import { saveProduct, uploadProductPhoto } from "@/lib/actions";
import type { Product } from "@/lib/types";
import Icon from "./Icons";
import Pic from "./Pic";
import PhotoButton from "./PhotoButton";
import ProductForm from "./ProductForm";
function ProductRow({ p, storeId, edit }: { p: Product; storeId: number; edit: () => void }) {
  const [price, setPrice] = useState(String(p.price)), [stock, setStock] = useState(!!p.in_stock), [msg, setMsg] = useState(""), [busy, go] = useTransition();
  // Follow changes that arrive from an Excel import without losing the "Saved" note.
  const [seen, setSeen] = useState(p);
  if (seen.price !== p.price || seen.in_stock !== p.in_stock) { setSeen(p); setPrice(String(p.price)); setStock(!!p.in_stock); }
  const save = (st: boolean) => go(async () => { const r = await saveProduct(storeId, { id: p.id, price: Number(price), in_stock: st }); if (r.ok) setStock(st); setMsg(r.ok ? "Saved" : r.error); });
  return <div className={"prow" + (stock ? "" : " gone")}><PhotoButton label={`${p.photo ? "Change" : "Add"} photo of ${p.name}`} send={uploadProductPhoto.bind(null, storeId, p.id)}><span className="thumb"><Pic p={p} /></span></PhotoButton><button className="grow rowname" onClick={edit} aria-label={`Edit ${p.name}, ${p.unit}`}><b>{p.name}</b><small>{p.unit} · MRP ₹{p.mrp} · <u>Edit</u></small></button>
    <label className="pricein">₹<input inputMode="numeric" aria-label={`Price of ${p.name}`} value={price} onChange={(e) => { setPrice(e.target.value); setMsg(""); }} onBlur={() => Number(price) !== p.price && save(stock)} /></label>
    <button className={"toggle" + (stock ? " on" : "")} role="switch" aria-checked={stock} aria-label={`${p.name} in stock`} disabled={busy} onClick={() => save(!stock)}><i /></button><em className={msg === "Saved" ? "ok" : "err"} role="status">{msg}</em></div>;
}
const SHOW = [["", "All"], ["out", "Out of stock"], ["pic", "No photo"]] as const;
const bare = (p: Product) => !p.photo && p.art === "box";
/** The three ways in sit on top, then everything the shop sells with a search box. */
export function ProductList({ items, storeId, addHref, ready }: { items: Product[]; storeId: number; addHref: string; ready: number }) {
  const [open, setOpen] = useState<Product | "new" | null>(null), [q, setQ] = useState(""), [show, setShow] = useState(""), [note, setNote] = useState(""), dq = useDeferredValue(q);
  const count = { "": items.length, out: items.filter((p) => !p.in_stock).length, pic: items.filter(bare).length } as Record<string, number>;
  const words = dq.toLowerCase().split(/\s+/).filter(Boolean), list = items.filter((p) => (show === "out" ? !p.in_stock : show === "pic" ? bare(p) : true) && words.every((w) => `${p.name} ${p.sub} ${p.unit}`.toLowerCase().includes(w)));
  return <><div className="ways"><Link className="readybar" href={addHref}><span><b>Choose ready products</b><small>{ready} with photos. Tick and set your price.</small></span><Icon n="right" s={20} /></Link>
    <button className="readybar own" onClick={() => { setNote(""); setOpen("new"); }}><span><b>Add your own product</b><small>Take a photo, type the name and price.</small></span><Icon n="plus" s={20} /></button></div>
    {note && <p className="ok" role="status">{note}</p>}
    {items.length > 0 ? <><div className="find listfind"><input type="search" placeholder="Search your products" aria-label="Search your products" value={q} onChange={(e) => setQ(e.target.value)} /></div><div className="chips" role="group" aria-label="Show">{SHOW.map(([k, n]) => (!k || count[k] > 0 || show === k) && <button key={k} className={show === k ? "on" : ""} onClick={() => setShow(k)}>{n} {count[k]}</button>)}</div>
      {list.length ? <div className="plist">{list.map((p) => <ProductRow key={p.id} p={p} storeId={storeId} edit={() => { setNote(""); setOpen(p); }} />)}</div> : <p className="lane0">Nothing matches.</p>}</> : <p className="lane0">No products yet. Start with the ready products above.</p>}
    {open && <ProductForm storeId={storeId} p={open === "new" ? undefined : open} groups={[...new Set(items.map((p) => p.sub))]} close={(n) => { setOpen(null); if (n) setNote(n); }} />}</>;
}
