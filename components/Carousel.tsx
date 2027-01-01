"use client";
import { Children, useEffect, useRef, useState } from "react";
import Icon from "./Icons";
/** A swipeable row with arrows on large screens. `auto` moves on by itself until the shopper touches it. */
export default function Carousel({ children, className, label, auto }: { children: React.ReactNode; className: string; label: string; auto?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), [at, setAt] = useState({ i: 0, start: true, end: false }), held = useRef(false), n = Children.count(children);
  const step = (d: number) => { const e = ref.current!, w = (e.children[0] as HTMLElement)?.offsetWidth ?? 200; const by = auto ? w + 12 : Math.max(w, e.clientWidth * 0.8); e.scrollTo({ left: d > 0 && e.scrollLeft + e.clientWidth >= e.scrollWidth - 8 ? 0 : e.scrollLeft + d * by, behavior: "smooth" }); };
  const track = () => { const e = ref.current; if (!e) return; const w = ((e.children[0] as HTMLElement)?.offsetWidth ?? 200) + 12; const end = e.scrollLeft + e.clientWidth >= e.scrollWidth - 8; setAt({ i: end ? n - 1 : Math.round(e.scrollLeft / w), start: e.scrollLeft < 8, end }); };
  useEffect(() => { track(); addEventListener("resize", track); return () => removeEventListener("resize", track); }, [n]); // eslint-disable-line
  useEffect(() => {
    if (!auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => { if (!held.current && !document.hidden) step(1); }, 5000);
    return () => clearInterval(t);
  }, [auto]); // eslint-disable-line
  const hold = () => { held.current = true; };
  return <div className={"car" + (auto ? " auto" : "")} role="group" aria-label={label} onPointerEnter={hold} onPointerDown={hold} onFocus={hold} onPointerLeave={() => { held.current = false; }}>
    <div className={className} ref={ref} onScroll={track}>{children}</div>
    {!at.start && <button className="arr l" aria-label="Back" onClick={() => step(-1)}><Icon n="left" /></button>}
    {!at.end && <button className="arr r" aria-label="More" onClick={() => step(1)}><Icon n="right" /></button>}
    {auto && n > 1 && <span className="dots" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} className={i === at.i ? "on" : ""} />)}</span>}
  </div>;
}
