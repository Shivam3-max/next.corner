"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
export default function Sort({ value }: { value: string }) {
  const r = useRouter(), path = usePathname(), sp = useSearchParams();
  return <label className="sort">Sort<select value={value} onChange={(e) => { const n = new URLSearchParams(sp); if (e.target.value) n.set("sort", e.target.value); else n.delete("sort"); r.replace(path + "?" + n); }}><option value="">Popular</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="off">Biggest saving</option></select></label>;
}
