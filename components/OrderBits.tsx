"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { askSwap, cancelOrder } from "@/lib/actions";
export function CancelButton({ code }: { code: string }) {
  const [sure, setSure] = useState(false), [err, setErr] = useState(""), r = useRouter();
  if (!sure) return <button className="btn ghost wide" onClick={() => setSure(true)}>Cancel order</button>;
  return <div className="card"><b>Cancel this order?</b>{err && <p className="err" role="alert">{err}</p>}<div className="two"><button className="btn ghost" onClick={() => setSure(false)}>Keep it</button><button className="btn danger" onClick={async () => { const x = await cancelOrder(code); if (x.ok) r.refresh(); else setErr(x.error); }}>Yes, cancel</button></div></div>;
}
export function SwapButton({ itemId, status }: { itemId: number; status?: string }) {
  const [open, setOpen] = useState(false), [why, setWhy] = useState(""), [err, setErr] = useState(""), r = useRouter();
  if (status) return <span className="pill">{status === "done" ? "Swap done" : "Swap requested"}</span>;
  if (!open) return <button className="btn ghost sm" onClick={() => setOpen(true)}>Easy Swap</button>;
  return <form className="swap" onSubmit={async (e) => { e.preventDefault(); const x = await askSwap(itemId, why); if (x.ok) r.refresh(); else setErr(x.error); }}><input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} placeholder="What's wrong with it?" aria-label="What's wrong with it?" /><button className="btn sm">Send</button>{err && <p className="err" role="alert">{err}</p>}</form>;
}
