"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Product } from "@/lib/types";
import Icon from "./Icons";
import ProductCard from "./Product";
const KEY = "nc_saved";
const read = (): number[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v.filter(Number.isInteger) : []; } catch { return []; } };
export function SaveButton({ id, name }: { id: number; name: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(read().includes(id)), [id]);
  return <button className={"round save" + (on ? " on" : "")} aria-pressed={on} aria-label={`Save ${name}`} onClick={() => { const l = read().filter((x) => x !== id); if (!on) l.unshift(id); localStorage.setItem(KEY, JSON.stringify(l.slice(0, 100))); setOn(!on); }}><Icon n="heart" /></button>;
}
export function SavedList() {
  const [items, setItems] = useState<Product[] | null>(null), [err, setErr] = useState(false);
  useEffect(() => { const ids = read(); if (!ids.length) { setItems([]); return; } fetch("/feed?ids=" + ids.join(",")).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setItems(d.items), () => setErr(true)); }, []);
  if (err) return <p className="mute">We couldn&apos;t load your saved items. Refresh to try again.</p>;
  if (!items) return <p className="mute">Loading…</p>;
  if (!items.length) return <div className="empty tall"><Icon n="heart" s={48} /><b>Nothing saved yet</b><p>Tap the heart on a product to keep it here.</p><Link className="btn" href="/">Start shopping</Link></div>;
  return <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>;
}
