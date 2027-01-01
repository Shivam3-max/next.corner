"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { savePayTo } from "@/lib/actions";
import { PayStore } from "./MoneyForms";
import { Sheet } from "./Sheet";
/** Where a shop's daily money goes. Saved numbers are shown shortened, and changing them starts from an empty form. */
export function PayToForm({ storeId, saved }: { storeId: number; saved: string }) {
  const [open, setOpen] = useState(false), [way, setWay] = useState<"upi" | "bank">("upi"), [f, setF] = useState({ name: "", upi: "", account: "", again: "", ifsc: "" }), [err, setErr] = useState(""), [busy, setBusy] = useState(false), r = useRouter();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setErr(""); };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (way === "bank" && f.account.replace(/\s/g, "") !== f.again.replace(/\s/g, "")) { setErr("The two account numbers don't match."); return; }
    setBusy(true); try { const x = await savePayTo(storeId, { way, name: f.name, upi: f.upi, account: f.account, ifsc: f.ifsc }); if (x.ok) { setOpen(false); setF({ name: "", upi: "", account: "", again: "", ifsc: "" }); r.refresh(); } else setErr(x.error); } catch { setErr("No connection. Try again."); } setBusy(false);
  };
  return <section className={"card payto" + (saved ? "" : " need")}><div className="shead"><h2>Where we send the money</h2>{saved && <button className="btn ghost sm" onClick={() => setOpen(true)}>Change</button>}</div>{saved ? <p><b>{saved}</b></p> : <><p>Add a UPI ID or bank account so daily payments can reach you.</p><button className="btn" onClick={() => setOpen(true)}>Add payment details</button></>}
    {open && <Sheet title="Where we send the money" close={() => setOpen(false)}><form className="easyform" onSubmit={send}>
      <div className="seg" role="group" aria-label="Pay by">{([["upi", "UPI"], ["bank", "Bank account"]] as const).map(([k, n]) => <button type="button" key={k} className={way === k ? "on" : ""} aria-pressed={way === k} onClick={() => { setWay(k); setErr(""); }}>{n}</button>)}</div>
      <label>Name on the account<input data-first required minLength={2} maxLength={60} value={f.name} onChange={set("name")} autoComplete="off" /></label>
      {way === "upi" ? <label>UPI ID<input required value={f.upi} onChange={set("upi")} placeholder="name@bank" autoCapitalize="none" autoCorrect="off" autoComplete="off" /></label> : <><label>Account number<input required inputMode="numeric" value={f.account} onChange={set("account")} autoComplete="off" /></label><label>Account number again<input required inputMode="numeric" value={f.again} onChange={set("again")} autoComplete="off" onPaste={(e) => e.preventDefault()} /></label><label>IFSC code<input required value={f.ifsc} onChange={set("ifsc")} maxLength={11} placeholder="11 letters and numbers" autoCapitalize="characters" autoComplete="off" /></label></>}
      <p className="mute">Only you and NextCorner see this.</p>{err && <p className="err" role="alert">{err}</p>}<button className="btn wide" disabled={busy}>{busy ? "Saving…" : "Save"}</button></form></Sheet>}</section>;
}
/** Admin sends one shop's money: scan, pay, then record the reference, all in one place. */
export function SendMoney({ id, shop, amount, lines, children }: { id: number; shop: string; amount: number; lines: [string, string][]; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <><button className="btn sm" onClick={() => setOpen(true)}>Pay</button>{open && <Sheet title={`Pay ${shop} ₹${amount.toLocaleString("en-IN")}`} close={() => setOpen(false)}>{children}{lines.length > 0 ? <dl className="payline">{lines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <p className="note">This shop hasn&apos;t added payment details yet. They add them under Earnings, or you can on the shop&apos;s page.</p>}<h3>Sent it? Record it here</h3><PayStore id={id} amount={amount} /></Sheet>}</>;
}
