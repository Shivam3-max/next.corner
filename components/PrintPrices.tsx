"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { holdPrinting, savePrintPrices } from "@/lib/actions";
import { FINISHES, FINISH_KEYS, INKS, INK_KEYS, PAPERS, PAPER_KEYS, SIZES, SIZE_KEYS, START_RATES, type Rates } from "@/lib/print";
import Act from "./Act";
const text = (n: number | null) => (n === null ? "" : String(n)), num = (v: string) => (v.trim() === "" ? null : Number(v));
/** A shop's printing prices. An empty box means the shop doesn't do that. Used by the shop and by Admin. */
export default function PrintPrices({ storeId, now, off }: { storeId: number; now: Rates | null; off: boolean }) {
  const [f, setF] = useState<Rates>(now ?? START_RATES), [err, setErr] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false), r = useRouter();
  const put = (g: (x: Rates) => void) => { const x = structuredClone(f); g(x); setF(x); setDone(false); };
  const box = (label: string, v: number | null, set: (x: Rates, n: number | null) => void) => <span className="pricein">₹<input inputMode="numeric" aria-label={label} value={text(v)} maxLength={4} placeholder="–" onChange={(e) => put((x) => set(x, num(e.target.value.replace(/\D/g, ""))))} /></span>;
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(""); setDone(false);
    try { const x = await savePrintPrices(storeId, f); if (x.ok) { setDone(true); r.refresh(); } else setErr(x.error); } catch { setErr("No connection. Try again."); }
    setBusy(false);
  }
  return <form className="card printprices" onSubmit={save}><div className="shead"><h2>Printing prices</h2>{now && <Act kind={off ? "sm" : "ghost sm"} run={holdPrinting.bind(null, storeId, !off)}>{off ? "Start printing again" : "Pause printing"}</Act>}</div>
    {!now && <p className="note">These are only starting prices. Change them to yours, then press Save. Shoppers can send prints after that.</p>}{now && off && <p className="note warn">Printing is paused. Shoppers can&apos;t send new prints. Finish the ones you already have.</p>}
    <p className="mute">Leave a box empty if the shop doesn&apos;t do it. Write 0 if it is free.</p>
    <table><thead><tr><th>One page</th>{INK_KEYS.map((i) => <th key={i}>{INKS[i][0]}</th>)}</tr></thead><tbody>{SIZE_KEYS.map((s) => <tr key={s}><th scope="row">{SIZES[s][0]}<small>{SIZES[s][1]}</small></th>{INK_KEYS.map((i) => <td key={i}>{box(`${s} ${INKS[i][0].toLowerCase()}, one page`, f.page[s][i], (x, n) => { x.page[s][i] = n; })}</td>)}</tr>)}</tbody></table>
    <h3>Better paper, extra for each sheet</h3>{PAPER_KEYS.map((p) => p !== "plain" && <div className="jobline" key={p}><span className="grow">{PAPERS[p][0]}<small>{PAPERS[p][1]}</small></span>{box(PAPERS[p][0] + ", extra for each sheet", f.paper[p], (x, n) => { x.paper[p] = n; })}</div>)}
    <h3>Finishing</h3>{FINISH_KEYS.map((p) => p !== "none" && <div className="jobline" key={p}><span className="grow">{FINISHES[p][0]}<small>{p === "laminate" ? "For each sheet" : "For each copy"}</small></span>{box(FINISHES[p][0], f.finish[p], (x, n) => { x.finish[p] = n; })}</div>)}
    <label className="tickrow"><input type="checkbox" checked={f.both} onChange={(e) => put((x) => { x.both = e.target.checked; })} />We can print on both sides</label>
    <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save prices"}</button>{done && <p className="good" role="status">Saved.</p>}{err && <p className="err" role="alert">{err}</p>}</form>;
}
