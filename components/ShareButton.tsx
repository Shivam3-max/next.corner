"use client";
import { useState } from "react";
import Icon from "./Icons";
export default function ShareButton({ title }: { title: string }) {
  const [done, setDone] = useState(false);
  return <button className="round" aria-label={done ? "Link copied" : `Share ${title}`} onClick={async () => { try { if (navigator.share) await navigator.share({ title, url: location.href }); else { await navigator.clipboard.writeText(location.href); setDone(true); setTimeout(() => setDone(false), 1800); } } catch { /* the shopper closed the share sheet */ } }}><Icon n={done ? "check" : "share"} /></button>;
}
