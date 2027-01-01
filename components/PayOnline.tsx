"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PayStart } from "@/lib/actions";
import type { Result } from "@/lib/types";
type Done = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type Rzp = new (o: object) => { open: () => void };
const load = () => new Promise<void>((ok, no) => { if ("Razorpay" in window) return ok(); const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => ok(); s.onerror = no; document.body.append(s); });
export default function PayOnline({ about, name, phone, label, start, finish, failed }: { about: string; name: string; phone: string | null; label: string; start: () => Promise<PayStart>; finish: (order: string, payment: string, signature: string) => Promise<Result>; failed: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), r = useRouter();
  async function go() {
    setBusy(true); setErr("");
    try {
      const p = await start();
      if (!p.ok) { setErr(p.error); setBusy(false); return; }
      await load();
      new ((window as unknown as { Razorpay: Rzp }).Razorpay)({
        key: p.key, order_id: p.order, amount: p.paise, currency: "INR", name: "NextCorner", description: about, prefill: { name, ...(phone && { contact: "+91" + phone }) }, theme: { color: "#2434d6" },
        handler: async (d: Done) => { const x = await finish(d.razorpay_order_id, d.razorpay_payment_id, d.razorpay_signature); if (!x.ok) setErr(x.error); setBusy(false); r.refresh(); },
        modal: { ondismiss: () => setBusy(false) },
      }).open();
    } catch { setErr(failed); setBusy(false); }
  }
  return <><button className="btn wide" disabled={busy} onClick={go}>{busy ? "Opening…" : label}</button>{err && <p className="err" role="alert">{err}</p>}</>;
}
