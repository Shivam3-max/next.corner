"use client";
import { useEffect, useRef, useState } from "react";
export default function Alarm({ fresh }: { fresh: number }) {
  const [on, setOn] = useState(false), ctx = useRef<AudioContext | null>(null);
  const ring = () => { const c = ctx.current; if (!c) return; [0, .22, .44].forEach((t, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = [880, 1175, 1568][i]; g.gain.setValueAtTime(.35, c.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + t + .2); o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + .21); }); };
  useEffect(() => { document.title = fresh ? `(${fresh}) New order` : "Store desk | NextCorner"; if (!on || !fresh) return; ring(); const t = setInterval(ring, 5000); return () => clearInterval(t); }, [on, fresh]);
  return <button className={"btn " + (on ? "ghost" : "")} onClick={() => { if (!ctx.current) ctx.current = new AudioContext(); ctx.current.resume(); setOn(!on); if (!on) ring(); }}>{on ? "Sound is on" : "Turn on order sound"}</button>;
}
