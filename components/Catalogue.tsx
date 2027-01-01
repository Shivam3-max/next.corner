"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { listFromCatalogue } from "@/lib/actions";
import { CATEGORIES, MASTER, type Master } from "@/lib/catalog";
import { Shot } from "./Pic";
type Edit = { mrp: string; price: string };
/** The ready-made catalogue. With a store it ticks products into that shop; without one it is a plain browser for admin. */
export default function Catalogue({ storeId, listed = [], cat: own = "", back }: { storeId?: number; listed?: string[]; cat?: string; back?: string }) {
  const [cat, setCat] = useState(own), [sub, setSub] = useState(""), [q, setQ] = useState(""), [on, setOn] = useState<Set<string>>(new Set()), [edit, setEdit] = useState<Record<string, Edit>>({});
  const [msg, setMsg] = useState(""), [done, setDone] = useState(""), [busy, setBusy] = useState(false), router = useRouter(), dq = useDeferredValue(q), have = useMemo(() => new Set(listed), [listed]);
  const inCat = MASTER.filter((m) => !cat || m.cat === cat), subs = cat ? [...new Set(inCat.map((m) => m.sub))] : [];
  const words = dq.toLowerCase().replace(/'/g, "").split(/\s+/).filter(Boolean);
  const list = inCat.filter((m) => (!sub || m.sub === sub) && words.every((w) => `${m.name} ${m.brand} ${m.sub} ${m.words}`.toLowerCase().replace(/'/g, "").includes(w)));
  const free = list.filter((m) => !have.has(m.id)), allOn = free.length > 0 && free.every((m) => on.has(m.id));
  const flip = (ids: string[], v: boolean) => { setDone(""); setOn((s) => { const n = new Set(s); ids.forEach((i) => (v ? n.add(i) : n.delete(i))); return n; }); };
  const val = (m: Master) => edit[m.id] ?? { mrp: String(m.mrp), price: String(m.price) };
  const change = (m: Master, k: keyof Edit, v: string) => { setEdit((e) => ({ ...e, [m.id]: { ...val(m), [k]: v.replace(/\D/g, "").slice(0, 6) } })); flip([m.id], true); };
  const wrong = (m: Master) => { const v = val(m), a = Number(v.mrp), b = Number(v.price); return !a || !b ? "Enter both prices" : b > a ? "Above the MRP" : ""; };
  const save = async () => {
    const picks = MASTER.filter((m) => on.has(m.id)), bad = picks.find(wrong);
    if (bad) { setMsg(`${bad.name}: ${wrong(bad).toLowerCase()}.`); return; }
    setBusy(true); setMsg("");
    try { const r = await listFromCatalogue(storeId!, picks.map((m) => ({ id: m.id, mrp: Number(val(m).mrp), price: Number(val(m).price) }))); if (r.ok) { setDone(`${r.added} ${r.added === 1 ? "product" : "products"} now in the shop.`); setOn(new Set()); router.refresh(); } else setMsg(r.error); }
    catch { setMsg("That didn't save. Check your internet and try again."); }
    setBusy(false);
  };
  return <div className="cata"><div className="shead"><h1>{storeId ? "Choose products" : "Ready-made catalogue"}</h1><span className="mute">{MASTER.length} products</span></div>
    <p className="mute lead">{storeId ? "Tick what the shop sells. Change the MRP and price to match the pack on the shelf, then add them all at once." : "Every product here has a photo, size and price ready. Open a shop and choose products to list them."}</p>
    <div className="catafind"><input type="search" placeholder="Search by name or brand" aria-label="Search the catalogue" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Category" value={cat} onChange={(e) => { setCat(e.target.value); setSub(""); }}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</select></div>
    {subs.length > 1 && <div className="chips" role="group" aria-label="Group"><button className={sub ? "" : "on"} onClick={() => setSub("")}>All</button>{subs.map((s) => <button key={s} className={s === sub ? "on" : ""} onClick={() => setSub(s)}>{s}</button>)}</div>}
    <div className="catabar"><span>{list.length} {list.length === 1 ? "product" : "products"}{storeId && list.length > free.length ? `, ${list.length - free.length} already in the shop` : ""}</span>{storeId && free.length > 0 && <button className="btn ghost sm" onClick={() => flip(free.map((m) => m.id), !allOn)}>{allOn ? "Untick these" : `Tick all ${free.length}`}</button>}</div>
    <div className="catagrid">{list.map((m) => { const has = have.has(m.id), t = on.has(m.id), v = val(m), w = t && wrong(m); return <div key={m.id} className={"cataitem" + (t ? " on" : "") + (has ? " has" : "")}>
      <label><span className="thumb"><Shot pic={m.pic} /></span><span className="grow"><b>{m.name}</b><small>{m.unit} · {m.sub}</small>{has && <em>In the shop</em>}</span>{storeId && !has && <input type="checkbox" checked={t} onChange={(e) => flip([m.id], e.target.checked)} aria-label={`Sell ${m.name}, ${m.unit}`} />}</label>
      {storeId && !has ? <div className="cataprice"><label>MRP ₹<input inputMode="numeric" value={v.mrp} onChange={(e) => change(m, "mrp", e.target.value)} aria-label={`MRP of ${m.name}`} /></label><label>Price ₹<input inputMode="numeric" value={v.price} onChange={(e) => change(m, "price", e.target.value)} aria-label={`Price of ${m.name}`} /></label></div> : !has && <p className="mute">MRP ₹{m.mrp} · Price ₹{m.price}</p>}{w && <p className="err">{w}</p>}</div>; })}</div>
    {!list.length && <p className="lane0">No product matches. {storeId && <>Add it yourself from <Link className="linkbtn" href={back!}>Products</Link>.</>}</p>}
    {storeId && (on.size > 0 || msg || done) && <div className="catasave" role="status"><span>{msg ? <b className="err">{msg}</b> : done ? <b className="ok">{done}</b> : <b>{on.size} ticked</b>}</span>{back && done && <Link className="btn ghost" href={back}>See the shop&apos;s products</Link>}{on.size > 0 && <button className="btn" disabled={busy} onClick={save}>{busy ? "Adding…" : `Add ${on.size} ${on.size === 1 ? "product" : "products"}`}</button>}</div>}</div>;
}
