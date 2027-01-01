"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Product } from "@/lib/types";
import { RULES } from "@/lib/config";

export type BagItem = Pick<Product, "id" | "name" | "unit" | "price" | "mrp" | "art" | "color" | "photo" | "store_id" | "store_name">;
type Bag = Record<number, { p: BagItem; qty: number }>;
type Ctx = { bag: Bag; ready: boolean; count: number; subtotal: number; storeCount: number; set: (p: BagItem, qty: number) => void; clear: () => void; open: boolean; setOpen: (v: boolean) => void };
const C = createContext<Ctx | null>(null);
export const useBag = () => useContext(C)!;

export function BagProvider({ corner, children }: { corner: string; children: React.ReactNode }) {
  const key = "nc_bag_" + corner;
  const [bag, setBag] = useState<Bag>({});
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const load = () => { try { setBag(Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(key) || "{}") as Bag).filter(([, v]) => v?.qty > 0 && typeof v.p?.price === "number"))); } catch { setBag({}); } setReady(true); };
    load();
    const sync = (e: StorageEvent) => { if (e.key === key) load(); };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, [key]);
  const save = useCallback((f: (b: Bag) => Bag) => setBag((b) => { const n = f(b); localStorage.setItem(key, JSON.stringify(n)); return n; }), [key]);
  const set = useCallback((p: BagItem, qty: number) => save((b) => {
    const n = { ...b };
    if (qty <= 0) delete n[p.id];
    else n[p.id] = { qty: Math.min(qty, RULES.maxQty), p: { id: p.id, name: p.name, unit: p.unit, price: p.price, mrp: p.mrp, art: p.art, color: p.color, photo: p.photo, store_id: p.store_id, store_name: p.store_name } };
    return n;
  }), [save]);
  const clear = useCallback(() => save(() => ({})), [save]);
  const v = useMemo(() => {
    const l = Object.values(bag);
    return { bag, ready, set, clear, open, setOpen, count: l.reduce((t, x) => t + x.qty, 0), subtotal: l.reduce((t, x) => t + x.qty * x.p.price, 0), storeCount: new Set(l.map((x) => x.p.store_id)).size };
  }, [bag, ready, set, clear, open]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
