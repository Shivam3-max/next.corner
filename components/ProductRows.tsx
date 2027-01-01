"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveProduct, uploadProductPhoto } from "@/lib/actions";
import type { Product } from "@/lib/types";
import Pic from "./Pic";
import PhotoButton from "./PhotoButton";
export function ProductRow({ p, storeId }: { p: Product; storeId: number }) {
  const [price, setPrice] = useState(String(p.price)), [stock, setStock] = useState(!!p.in_stock), [msg, setMsg] = useState(""), [busy, go] = useTransition();
  // Follow changes that arrive from an Excel import without losing the "Saved" note.
  const [seen, setSeen] = useState(p);
  if (seen.price !== p.price || seen.in_stock !== p.in_stock) { setSeen(p); setPrice(String(p.price)); setStock(!!p.in_stock); }
  const save = (st: boolean) => go(async () => { const r = await saveProduct(storeId, { id: p.id, price: Number(price), in_stock: st }); if (r.ok) setStock(st); setMsg(r.ok ? "Saved" : r.error); });
  return <div className={"prow" + (stock ? "" : " gone")}><PhotoButton label={`${p.photo ? "Change" : "Add"} photo of ${p.name}`} send={uploadProductPhoto.bind(null, storeId, p.id)}><span className="thumb"><Pic p={p} /></span></PhotoButton><span className="grow"><b>{p.name}</b><small>{p.unit} · MRP ₹{p.mrp}</small></span>
    <label className="pricein">₹<input inputMode="numeric" aria-label={`Price of ${p.name}`} value={price} onChange={(e) => { setPrice(e.target.value); setMsg(""); }} onBlur={() => Number(price) !== p.price && save(stock)} /></label>
    <button className={"toggle" + (stock ? " on" : "")} role="switch" aria-checked={stock} aria-label={`${p.name} in stock`} disabled={busy} onClick={() => save(!stock)}><i /></button><em className={msg === "Saved" ? "ok" : "err"} role="status">{msg}</em></div>;
}
export function AddProduct({ storeId }: { storeId: number }) {
  const [open, setOpen] = useState(false), [msg, setMsg] = useState(""), r = useRouter();
  if (!open) return <button className="btn ghost" onClick={() => { setOpen(true); setMsg(""); }}>Add a product</button>;
  return <form className="card addp" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget), g = (k: string) => String(f.get(k) || ""); const x = await saveProduct(storeId, { name: g("name"), unit: g("unit"), sub: g("sub"), mrp: Number(g("mrp")), price: Number(g("price")), in_stock: true }); if (x.ok) { setOpen(false); r.refresh(); } else setMsg(x.error); }}>
    <label>Name<input name="name" required maxLength={60} /></label><label>Size<input name="unit" required placeholder="500 g" /></label><label>Group<input name="sub" placeholder="Snacks" /></label><label>MRP ₹<input name="mrp" required inputMode="numeric" /></label><label>Your price ₹<input name="price" required inputMode="numeric" /></label><div className="two"><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Close</button><button className="btn">Add</button></div>{msg && <p className="err" role="alert">{msg}</p>}</form>;
}
