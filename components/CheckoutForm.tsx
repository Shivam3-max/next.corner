"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { checkout, confirmCode, quote, requestCode } from "@/lib/actions";
import { RULES, rupees } from "@/lib/config";
import { useBag } from "./Bag";
import type { Spot } from "@/lib/geo";
import type { MapConf } from "@/lib/services";
import DoorPoint from "./DoorPoint";
import Pic from "./Pic";
import Icon from "./Icons";
type Q = Awaited<ReturnType<typeof quote>>;
type Saved = { name: string; phone: string; address: string; lat: number | null; lng: number | null } | null;
export default function CheckoutForm({ corner, city, slot, last, otp, near, map }: { near: Spot; map: MapConf; corner: string; city: string; slot: { live: boolean; label: string }; last: Saved; otp: boolean }) {
  const { bag, ready, set, clear, count } = useBag(), router = useRouter();
  const [q, setQ] = useState<Q | null>(null), [f, setF] = useState({ name: last?.name ?? "", phone: last?.phone ?? "", address: last?.address ?? "", note: "", pay: "upi" });
  const [door, setDoor] = useState<Spot | null>(last?.lat && last.lng ? { lat: last.lat, lng: last.lng } : null);
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [placed, setPlaced] = useState(false), [codeSent, setSent] = useState(false), [code, setCode] = useState(""), [confirmed, setConfirmed] = useState(!otp);
  const ids = JSON.stringify(Object.fromEntries(Object.entries(bag).map(([k, v]) => [k, v.qty])));
  useEffect(() => { if (!ready) return; let live = true; quote(JSON.parse(ids)).then((x) => live && setQ(x), () => live && setErr("We couldn't load prices. Check your connection.")); return () => { live = false; }; }, [ids, ready]);
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  if (placed) return <div className="empty tall"><b>Order placed</b><p>Opening your order…</p></div>;
  if (ready && !count) return <div className="empty tall"><Icon n="bag" s={48} /><b>Your Bag is empty</b><p>Add a few things first.</p><Link className="btn" href="/">Start shopping</Link></div>;
  const gone = q?.lines.filter((l) => !l.available) ?? [], later = q?.later ?? [], when = q?.slot ?? slot, mixed = later.length > 0 && q!.lines.some((l) => l.available && !later.some((s) => s.id === l.store_id));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!q || busy) return; setErr(""); setBusy(true);
    try {
      if (!confirmed) {
        if (codeSent) { const r = await confirmCode(f.phone, code); if (!r.ok) { setErr(r.error); setBusy(false); return; } }
        else {
          const r = await requestCode(f.phone);
          if (!r.ok) { setErr(r.error); setBusy(false); return; }
          if (!r.known) { setSent(true); setCode(""); setBusy(false); return; }
        }
        setConfirmed(true);
      }
      const r = await checkout({ ...f, bag: JSON.parse(ids), expected: q.total, slot: q.slot?.label, lat: door?.lat, lng: door?.lng });
      if (r.ok) { setPlaced(true); clear(); router.push("/orders/" + r.code); return; }
      setErr(r.error); setQ(await quote(JSON.parse(ids)));
    } catch { setErr("Something went wrong. Your order was not confirmed. Check Orders before trying again."); }
    setBusy(false);
  }
  async function resend() {
    setBusy(true); setErr(""); setCode("");
    try { const r = await requestCode(f.phone); if (!r.ok) setErr(r.error); } catch { setErr("No connection. Try again."); }
    setBusy(false);
  }
  return (
    <form className="checkout" onSubmit={submit}>
      <div><h1 className="h1">Checkout</h1>
        <section className="card"><h2>Where should we bring it?</h2><p className="mute">{corner}, {city}</p>
          <label>House number and street<textarea required rows={2} value={f.address} onChange={(e) => { up("address")(e); /* a new address must not keep the old door */ if (last?.lat && door?.lat === last.lat) setDoor(null); }} autoComplete="street-address" placeholder="House 1234, second floor, near the park" /></label>
          <DoorPoint conf={map} at={door} near={near} set={setDoor} />
          <div className="two"><label>Your name<input required value={f.name} onChange={up("name")} autoComplete="name" /></label><label>Mobile number<input required inputMode="tel" value={f.phone} onChange={(e) => { up("phone")(e); setSent(false); setConfirmed(!otp); }} autoComplete="tel-national" /></label></div>
          {codeSent && !confirmed && <label>6-digit code sent to your phone<input required inputMode="numeric" autoComplete="one-time-code" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>}
          {codeSent && !confirmed && <button type="button" className="btn ghost sm" disabled={busy} onClick={resend}>Send a new code</button>}
          <label>Note for the Runner (optional)<input value={f.note} onChange={up("note")} maxLength={200} placeholder="Ring the bell twice" /></label></section>
        <section className="card"><h2>How will you pay?</h2><div className="pays">{[["upi", "UPI at the door", "One scan covers every store"], ["cash", "Cash at the door", "Keep change ready if you can"]].map(([v, t, d]) => <label key={v} className={f.pay === v ? "on" : ""}><input type="radio" name="pay" value={v} checked={f.pay === v} onChange={up("pay")} /><span><b>{t}</b><small>{d}</small></span></label>)}</div></section></div>
      <aside className="card"><h2>Your Bag</h2><p className="mute">{when.live ? "Arrives in " : "Arrives: "}{when.label}</p>
        {later.length > 0 && <div className="note warn">{later.map((s) => `${s.name}: ${s.opens.replace(/^[OC]/, (x) => x.toLowerCase())}`).join(". ")}. {q?.slot ? "Your whole Bag comes together then." : "These shops are never open at the same time, so please order separately."}{mixed && <> <button type="button" className="btn ghost sm" onClick={() => q!.lines.forEach((l) => later.some((s) => s.id === l.store_id) && bag[l.id] && set(bag[l.id].p, 0))}>Remove their items to get the rest sooner</button></>}</div>}
        {!q ? <p className="mute">Checking prices…</p> : <>{gone.length > 1 && <p className="note warn">{gone.length} items can&apos;t be ordered right now. <button type="button" className="btn ghost sm" onClick={() => gone.forEach((l) => bag[l.id] && set(bag[l.id].p, 0))}>Remove them all</button></p>}{q.lines.map((l) => <div className={"bagline" + (l.available ? "" : " gone")} key={l.id}><span className="thumb"><Pic p={l} /></span><span className="grow"><b>{l.name}</b><small>{l.id < 0 ? (l.available ? `${l.unit} · ${l.store_name}` : "Can't be printed now. Remove it and set it up again.") : l.available ? `${l.qty} × ${rupees(l.price)} · ${l.store_name}` : l.paused ? `${l.store_name} is closed` : "Sold out"}</small></span>{l.available ? <b>{rupees(l.price * l.qty)}</b> : <button type="button" className="btn ghost sm" onClick={() => set(bag[l.id].p, 0)}>Remove</button>}</div>)}
          <dl><div><dt>Items</dt><dd>{rupees(q.subtotal)}</dd></div><div><dt>Delivery</dt><dd>{rupees(q.fee)}</dd></div><div className="sum"><dt>To pay</dt><dd>{rupees(q.total)}</dd></div></dl></>}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn wide" disabled={busy || !q || !q.slot || gone.length > 0 || q.subtotal < RULES.minBag}>{busy ? "Please wait…" : gone.length ? "Remove unavailable items to order" : q && q.subtotal < RULES.minBag ? `Minimum Bag is ${rupees(RULES.minBag)}` : !confirmed && !codeSent ? "Confirm my number" : `Place order${q ? " · " + rupees(q.total) : ""}`}</button><p className="mute fine">By ordering you agree to our <Link href="/help/terms">terms</Link> and <Link href="/help/refunds">refunds</Link>.</p></aside>
    </form>
  );
}
