"use client";
import { useBag, type BagItem } from "./Bag";
export default function Reorder({ items }: { items: (BagItem & { qty: number })[] }) {
  const { set, setOpen, bag } = useBag();
  return <button className="btn ghost" onClick={() => { items.forEach((i) => set(i, Math.max(i.qty, bag[i.id]?.qty ?? 0))); setOpen(true); }}>Order again</button>;
}
