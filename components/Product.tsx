"use client";
import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/lib/types";
import { forgetPrint } from "@/lib/actions";
import { rupees } from "@/lib/config";
import { useBag, type BagItem } from "./Bag";
import Icon from "./Icons";
import Pic from "./Pic";
import { Sheet } from "./Sheet";

export function AddButton({ p, off, big }: { p: BagItem; off?: string; big?: boolean }) {
  const { bag, set, setOpen } = useBag();
  const q = bag[p.id]?.qty ?? 0;
  // A print job is made to order: change how it prints, or take it out. Its copies are part of the job.
  if (p.id < 0) return <span className="printbtns"><Link className="btn ghost sm" href={`/print?job=${-p.id}`} onClick={() => setOpen(false)}>Change</Link><button className="btn ghost sm" onClick={() => { set(p, 0); forgetPrint(-p.id).catch(() => {}); }}>Remove</button></span>;
  if (off) return <span className="soldout">{off}</span>;
  if (!q) return <button className={"add" + (big ? " big" : "")} onClick={() => set(p, 1)} aria-label={`Add ${p.name}`}>{big ? "Add to Bag" : "Add"}</button>;
  return (
    <span className={"stepper" + (big ? " big" : "")}>
      <button onClick={() => set(p, q - 1)} aria-label={`Remove one ${p.name}`}>−</button>
      <b aria-live="polite" key={q}>{q}</b>
      <button onClick={() => set(p, q + 1)} aria-label={`Add one more ${p.name}`}>+</button>
    </span>
  );
}
export const offText = (p: Product) => (p.paused ? "Closed" : !p.in_stock ? "Sold out" : undefined);
export const cutOf = (p: { price: number; mrp: number }) => Math.round((1 - p.price / p.mrp) * 100);

/** Several sizes: one button that opens the list. */
function SizeButton({ p }: { p: Product }) {
  const [open, setOpen] = useState(false), { bag } = useBag();
  const n = p.options!.reduce((t, o) => t + (bag[o.id]?.qty ?? 0), 0);
  return <><button className={"add sizes" + (n ? " has" : "")} onClick={() => setOpen(true)} aria-label={`Choose a size of ${p.name}`}>{n ? `${n} in Bag` : "Add"}<small>{p.options!.length} sizes</small></button>
    {open && <Sheet title={p.name} close={() => setOpen(false)}>{p.options!.map((o) => <div className="bagline" key={o.id}><span className="thumb"><Pic p={o} /></span><span className="grow"><b>{o.unit}</b><small>{rupees(o.price)} {o.mrp > o.price && <s>{rupees(o.mrp)}</s>}</small></span><AddButton p={o} off={offText(o)} /></div>)}</Sheet>}</>;
}

export default function ProductCard({ p, eager }: { p: Product; eager?: boolean }) {
  const off = p.options ? undefined : offText(p), cut = cutOf(p);
  return (
    <article className={"pcard" + (off ? " off" : "")}>
      <div className="pimg">
        <Link href={`/item/${p.id}`} aria-label={p.name} tabIndex={-1}><Pic p={p} eager={eager} /></Link>
        {cut >= 5 && <span className="cut">{cut}%<small>off</small></span>}
        <span className="padd">{p.options ? <SizeButton p={p} /> : <AddButton p={p} off={off} />}</span>
      </div>
      <span className="price"><b>{rupees(p.price)}</b>{p.mrp > p.price && <s>{rupees(p.mrp)}</s>}</span>
      <Link href={`/item/${p.id}`} className="pname">{p.name}</Link>
      <span className="punit">{p.options ? p.options.map((o) => o.unit).join(", ") : p.unit}</span>
      <Link href={`/stores/${p.store_slug}`} className="pstore"><Icon n="store" s={13} /><span>{p.store_name}</span></Link>
      {!off && p.later && <span className="plater">{p.later}</span>}
    </article>
  );
}
