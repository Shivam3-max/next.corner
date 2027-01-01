"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { finishPay, startPay } from "@/lib/actions";
type Done = { razorpay_payment_id: string; razorpay_signature: string };
type Rzp = new (o: object) => { open: () => void };
const load = () => new Promise<void>((ok, no) => { if ("Razorpay" in window) return ok(); const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => ok(); s.onerror = no; document.body.append(s); });
export default function PayOnline({ code, name, phone, label }: { code: string; name: string; phone: string; label: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), r = useRouter();
  async function go() {
    setBusy(true); setErr("");
    try {
      const p = await startPay(code);
      if (!p.ok) { setErr(p.error); setBusy(false); return; }
      await load();
      new ((window as unknown as { Razorpay: Rzp }).Razorpay)({
        key: p.key, order_id: p.order, amount: p.paise, currency: "INR", name: "NextCorner", description: "Order " + code, prefill: { name, contact: "+91" + phone }, theme: { color: "#2434d6" },
        handler: async (d: Done) => { const x = await finishPay(code, d.razorpay_payment_id, d.razorpay_signature); if (!x.ok) setErr(x.error); setBusy(false); r.refresh(); },
        modal: { ondismiss: () => setBusy(false) },
      }).open();
    } catch { setErr("Online payment didn't open. Pay your Runner instead."); setBusy(false); }
  }
  return <><button className="btn wide" disabled={busy} onClick={go}>{busy ? "Opening…" : label}</button>{err && <p className="err" role="alert">{err}</p>}</>;
}
