"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { returnShop, saveShopDetails, sendRequest } from "@/lib/actions";
import { RULES, rupees } from "@/lib/config";
import type { Hours } from "@/lib/hours";
import type { Result } from "@/lib/types";
import type { Step } from "@/lib/shops";
import HoursForm from "./HoursForm";
import Icon from "./Icons";

function useSave() {
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(false), r = useRouter();
  const save = async (fn: () => Promise<Result>) => { setBusy(true); setErr(""); setDone(false); try { const x = await fn(); if (x.ok) { setDone(true); r.refresh(); } else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false); };
  return { err, busy, done, save };
}
export type Details = { name: string; owner: string; phone: string; address: string };
export function DetailsForm({ storeId, now }: { storeId: number; now: Details }) {
  const [f, setF] = useState(now), { err, busy, done, save } = useSave(), up = (k: keyof Details) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return <form className="card hours" onSubmit={(e) => { e.preventDefault(); save(() => saveShopDetails(storeId, f)); }}><h2>Shop details</h2>
    <div className="two"><label>Shop name<input required value={f.name} onChange={up("name")} maxLength={80} /></label><label>Owner name<input required value={f.owner} onChange={up("owner")} maxLength={60} autoComplete="name" /></label></div>
    <div className="two"><label>Mobile number for orders<input required inputMode="tel" value={f.phone} onChange={up("phone")} autoComplete="tel-national" /></label><label>Shop number and street<input required value={f.address} onChange={up("address")} maxLength={200} placeholder="SCO 12, main market" autoComplete="street-address" /></label></div>
    <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save details"}</button>{done && <p className="good" role="status">Saved.</p>}{err && <p className="err" role="alert">{err}</p>}</form>;
}
/** What a new shop sees in place of orders, until it is approved. The request button comes last, and works only when the rest is done. */
export default function Setup({ storeId, steps, details, hours, items, sent, note, openFirst, links }: { links?: { products: string; fee: string }; storeId: number; steps: Step[]; details: Details; hours: Hours; items: number; sent: boolean; note: string | null; openFirst: string }) {
  const { err, busy, save } = useSave(), [open, setOpen] = useState<string>(openFirst), done = steps.filter((s) => s.done).length, all = done === steps.length;
  const text = { details: "Name, mobile number and address.", hours: "When you open and close, and your weekly off.", products: items ? `${items} product${items === 1 ? "" : "s"} added. Add as many as you like.` : "Pick from our ready list, upload a sheet, or add your own.", fee: links ? `${rupees(RULES.storeFee)} a month. Take it by UPI or cash, then record it below. The month starts when the shop opens.` : `${rupees(RULES.storeFee)} a month. Pay online, or pay your Corner Manager, who records it for you. The month starts when your shop opens.` };
  const go = { products: [links?.products ?? "/store/products", items ? "Add more" : "Add products"], fee: [links?.fee ?? "/store/earnings#fee", links ? "Record the fee" : "Pay the fee"] } as const;
  return <section className="setup"><div className="shead"><h1>{links ? "Set up this shop" : "Set up your shop"}</h1><span className="pill">{done} of {steps.length} done</span></div>
    {note && !sent && <p className="note warn">{links ? "Sent back with this note" : "Your Corner Manager wrote"}: {note}</p>}
    {sent && <p className="note good">{links ? "Request sent. The shop shows to shoppers once it is approved." : "Request sent. Your Corner Manager is checking your shop, and it shows to shoppers once approved. You can still change anything here."}</p>}
    <ol>{steps.map((s, i) => <li key={s.key} className={"card" + (s.done ? " done" : "")}><div className="srow"><i aria-hidden="true">{s.done ? <Icon n="check" s={16} /> : i + 1}</i><span className="grow"><b>{s.title}</b><small>{text[s.key]}</small></span>
      {s.key === "products" || s.key === "fee" ? (s.key === "fee" && s.done ? <span className="pill delivered">Paid</span> : <Link className={"btn sm" + (s.done ? " ghost" : "")} href={go[s.key][0]}>{go[s.key][1]}</Link>) : <button className={"btn sm" + (s.done || open === s.key ? " ghost" : "")} aria-expanded={open === s.key} onClick={() => setOpen(open === s.key ? "" : s.key)}>{open === s.key ? "Close" : s.done ? "Change" : "Fill in"}</button>}</div>
      {open === s.key && s.key === "details" && <DetailsForm storeId={storeId} now={details} />}{open === s.key && s.key === "hours" && <HoursForm storeId={storeId} now={hours} />}</li>)}
      {!sent && <li className="card last"><div className="srow"><i aria-hidden="true">{steps.length + 1}</i><span className="grow"><b>Send your request</b><small>{all ? links ? "Everything is ready. The office checks it, then the shop goes live." : "Everything is ready. Your Corner Manager checks it, then your shop goes live." : "Opens when the steps above are done."}</small></span><button className="btn" disabled={!all || busy} onClick={() => save(() => sendRequest(storeId))}>{busy ? "Sending…" : "Send request"}</button></div>{err && <p className="err" role="alert">{err}</p>}</li>}</ol></section>;
}
/** Admin returns a request, or hides a shop, with a reason the shop can read. */
export function SendBack({ id, label }: { id: number; label: string }) {
  const [open, setOpen] = useState(false), [note, setNote] = useState(""), { err, busy, save } = useSave();
  if (!open) return <button className="btn ghost sm" onClick={() => setOpen(true)}>{label}</button>;
  return <form className="sendback" onSubmit={(e) => { e.preventDefault(); save(() => returnShop(id, note)); }}><input autoFocus required minLength={5} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should the shop fix?" aria-label="What should the shop fix?" /><button className="btn sm" disabled={busy}>{label}</button><button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>Cancel</button>{err && <em className="err" role="alert">{err}</em>}</form>;
}
