"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { listFromCatalogue, removeProduct, saveProduct, uploadProductPhoto } from "@/lib/actions";
import type { Master } from "@/lib/catalog";
import type { Product } from "@/lib/types";
import Icon from "./Icons";
import Pic, { Shot } from "./Pic";
import { shrink } from "./PhotoButton";
import { Sheet } from "./Sheet";
const SIZES = ["100 g", "250 g", "500 g", "1 kg", "500 ml", "1 L", "1 piece", "1 pack"];
/** One pop-up for adding a product by hand and for correcting one. Typing a name offers the ready-made product first. */
export default function ProductForm({ storeId, p, groups, close }: { storeId: number; p?: Product; groups: string[]; close: (note?: string) => void }) {
  const [f, setF] = useState({ name: p?.name ?? "", unit: p?.unit ?? "", sub: p?.sub ?? "", mrp: p ? String(p.mrp) : "", price: p ? String(p.price) : "" });
  const [pic, setPic] = useState<{ blob: Blob; url: string } | null>(null), [ready, setReady] = useState<Master | null>(null), [master, setMaster] = useState<Master[]>([]);
  // If the product saves but its photo fails, trying again must finish that product, not add a second one.
  const made = useRef(p?.id ?? 0);
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [sure, setSure] = useState(false), r = useRouter();
  useEffect(() => { if (!p) import("@/lib/catalog").then((m) => setMaster(m.MASTER)); }, [p]);
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url); }, [pic]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { const v = k === "mrp" || k === "price" ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value; setF((o) => ({ ...o, [k]: v })); setErr(""); if (k === "name" || k === "unit") setReady(null); };
  const words = f.name.toLowerCase().split(/\s+/).filter(Boolean);
  const named = (m: Master) => words.every((w) => m.name.toLowerCase().includes(w));
  const same = !ready && f.name.trim().length > 2 ? master.filter((m) => words.every((w) => `${m.name} ${m.words}`.toLowerCase().includes(w))).sort((a, b) => Number(named(b)) - Number(named(a))).slice(0, 4) : [];
  const use = (m: Master) => { setReady(m); setPic(null); setF({ name: m.name, unit: m.unit, sub: m.sub, mrp: String(m.mrp), price: String(m.price) }); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); const mrp = Number(f.mrp), price = Number(f.price);
    if (price > mrp) { setErr("Your price can't be above the MRP."); return; }
    setBusy(true); setErr("");
    try {
      if (ready && !pic) { const x = await listFromCatalogue(storeId, [{ id: ready.id, mrp, price }]); if (!x.ok || !x.added) { setErr(x.ok ? "You already have this product." : x.error); setBusy(false); return; } }
      else {
        const x = await saveProduct(storeId, { ...f, id: made.current || undefined, mrp, price, in_stock: p ? !!p.in_stock : true });
        if (!x.ok) { setErr(x.error); setBusy(false); return; }
        made.current ||= Number(x.code);
        if (pic) { const fd = new FormData(); fd.set("photo", pic.blob, "photo"); const y = await uploadProductPhoto(storeId, made.current, fd); if (!y.ok) { setErr("The product is saved, but the photo isn't. " + y.error); setBusy(false); return; } }
      }
      r.refresh(); close(p ? "Saved." : `${f.name} is in your shop.`);
    } catch { setErr("That didn't save. Check your internet and try again."); setBusy(false); }
  };
  const gone = async () => { setBusy(true); try { const x = await removeProduct(storeId, p!.id); if (x.ok) { r.refresh(); close(`${p!.name} is removed.`); return; } setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); };
  return <Sheet title={p ? "Edit product" : "Add your own product"} close={() => close()}><form className="easyform" onSubmit={save}>
    <div className="shotrow"><span className="bigthumb">{pic ? <img className="photo" src={pic.url} alt="" /> : ready ? <Shot pic={ready.pic} /> : <Pic p={p ?? { art: "box" }} eager />}</span><span className="grow"><span className="btn ghost sm filebtn"><Icon n="camera" s={18} />{pic || p?.photo ? "Change photo" : "Take or choose photo"}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Product photo" disabled={busy} onChange={async (e) => { const x = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (x) { const blob = await shrink(x); setPic({ blob, url: URL.createObjectURL(blob) }); } }} /></span><small>Plain background, whole pack in view.</small></span></div>
    <label>Product name<input data-first value={f.name} onChange={set("name")} required minLength={2} maxLength={60} placeholder="Homemade Mango Pickle" autoComplete="off" /></label>
    {same.length > 0 && <div className="same"><small>Is it one of these? Tap to fill everything in.</small>{same.map((m) => <button type="button" key={m.id} onClick={() => use(m)}><span className="thumb"><Shot pic={m.pic} /></span><span className="grow"><b>{m.name}</b><small>{m.unit} · MRP ₹{m.mrp}</small></span><Icon n="right" s={18} /></button>)}</div>}
    <label>Size<input value={f.unit} onChange={set("unit")} required maxLength={30} placeholder="500 g" /></label>
    {!f.unit && <div className="quick" role="group" aria-label="Common sizes">{SIZES.map((s) => <button type="button" key={s} onClick={() => setF((o) => ({ ...o, unit: s }))}>{s}</button>)}</div>}
    <div className="two"><label>MRP ₹<input value={f.mrp} onChange={set("mrp")} required inputMode="numeric" placeholder="Printed on the pack" /></label><label>Your price ₹<input value={f.price} onChange={set("price")} required inputMode="numeric" placeholder="What shoppers pay" /></label></div>
    <label>Group (optional)<input value={f.sub} onChange={set("sub")} list="groups" maxLength={30} placeholder="Snacks" autoComplete="off" /></label><datalist id="groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="btn wide" disabled={busy}>{busy ? "Saving…" : p ? "Save changes" : "Add to my shop"}</button>
    {p && (sure ? <div className="stepsrow"><small>Remove it from your shop?</small><button type="button" className="btn ghost sm" onClick={() => setSure(false)}>Keep it</button><button type="button" className="btn sm danger" disabled={busy} onClick={gone}>Remove</button></div> : <button type="button" className="linkbtn" onClick={() => setSure(true)}>Remove this product</button>)}
  </form></Sheet>;
}
