"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Place } from "@/lib/pins";
/** Shows matching places and pin codes while someone types. Works with the arrow keys too. */
export default function PlaceBox({ value, onText, onPlace, placeholder, label, autoFocus, required, name }: { value: string; onText: (s: string) => void; onPlace: (p: Place) => void; placeholder?: string; label: string; autoFocus?: boolean; required?: boolean; name?: string }) {
  const [list, setList] = useState<Place[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(-1), [none, setNone] = useState(false), id = useId(), picked = useRef("");
  useEffect(() => {
    const q = value.trim(); setAt(-1); setNone(false);
    if (q.length < 2 || q === picked.current || (/^\d+$/.test(q) && q.length < 3)) { setList([]); return; }
    const c = new AbortController(), t = setTimeout(() => fetch("/places?q=" + encodeURIComponent(q), { signal: c.signal }).then((r) => r.json()).then((d: { places: Place[] }) => { setList(d.places); setNone(!d.places.length && /^\d{6}$/.test(q.replace(/\s/g, ""))); }, () => {}), 160);
    return () => { clearTimeout(t); c.abort(); };
  }, [value]);
  const choose = (p: Place) => { const t = p.more ? p.pin : `${p.place}, ${p.pin}`; picked.current = p.more ? "" : t; onText(t); if (!p.more) { setOpen(false); setList([]); onPlace(p); } };
  const show = open && list.length > 0;
  return <span className="placebox"><input name={name} required={required} value={value} data-first={autoFocus || undefined} placeholder={placeholder} aria-label={label} autoComplete="off" role="combobox" aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && at >= 0 ? `${id}-${at}` : undefined}
    onChange={(e) => { onText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
    onKeyDown={(e) => { if (!show) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length); } else if (e.key === "Enter" && at >= 0) { e.preventDefault(); choose(list[at]); } else if (e.key === "Escape") setOpen(false); }} />
    {show && <ul id={id} role="listbox" aria-label="Places">{list.map((p, i) => <li key={p.pin + p.place + i} id={`${id}-${i}`} role="option" aria-selected={i === at} className={i === at ? "on" : ""} onPointerDown={(e) => e.preventDefault()} onClick={() => choose(p)}><span><b>{p.place}{p.more ? ` and ${p.more} more` : ""}</b><small>{p.district === p.state ? p.state : `${p.district}, ${p.state}`}</small></span><em>{p.pin}</em></li>)}</ul>}
    {open && none && <span className="nopin" role="status">That pin code doesn&apos;t exist. Please check it.</span>}</span>;
}
