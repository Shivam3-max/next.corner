"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { importProducts } from "@/lib/actions";
import type { Preview } from "@/lib/sheet";
const n = (x: number, w: string) => `${x} ${w}${x === 1 ? "" : "s"}`;
export default function ImportSheet({ storeId }: { storeId: number }) {
  const [file, setFile] = useState<File | null>(null), [p, setP] = useState<Preview | null>(null), [msg, setMsg] = useState(""), [done, setDone] = useState(""), [busy, setBusy] = useState(false), r = useRouter();
  const send = async (f: File, save: boolean) => {
    setBusy(true); setMsg(""); setDone("");
    try {
      const fd = new FormData(); fd.set("file", f);
      const x = await importProducts(storeId, save, fd);
      if (!x.ok) { setMsg(x.error); setP(null); }
      else if (save) { setDone(`Saved. ${n(x.preview.add.length, "product")} added, ${x.preview.update.length} updated.`); setP(null); setFile(null); r.refresh(); }
      else { setFile(f); setP(x.preview); }
    } catch { setMsg("The file didn't upload. If you changed it after choosing it, choose it again."); setP(null); }
    setBusy(false);
  };
  const changes = p ? p.add.length + p.update.length : 0;
  return <section className="card"><h2>Add many products with Excel</h2><p className="mute">Download the sheet, fill it, then upload it. You check everything before it is saved.</p>
    <div className="stepsrow"><a className="btn ghost sm" href={`/products-sheet/${storeId}`} download>1. Download sheet</a><span className="btn sm filebtn">{busy && !p ? "Checking…" : "2. Upload filled sheet"}<input type="file" aria-label="Upload filled sheet" accept=".xlsx,.csv" disabled={busy} onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (f) send(f, false); }} /></span></div>
    {msg && <p className="err" role="alert">{msg}</p>}{done && <p className="ok" role="status">{done}</p>}
    {p && <div className="prev"><p role="status"><b>{n(p.add.length, "new product")}, {n(p.update.length, "change")}</b>{p.same > 0 && `, ${p.same} already the same`}{p.problems.length > 0 && `, ${n(p.problems.length, "row")} to fix`}</p>
      {p.problems.length > 0 && <div className="probs"><b>These rows will be skipped</b><ul>{p.problems.slice(0, 50).map((x, i) => <li key={i}>Row {x.line}: {x.text}</li>)}</ul>{p.problems.length > 50 && <p>and {p.problems.length - 50} more</p>}</div>}
      {changes > 0 && <div className="tablewrap"><table><thead><tr><th>Product</th><th>MRP</th><th>Price</th><th>What happens</th></tr></thead><tbody>{[...p.update.map((x) => ({ ...x, t: `Update, was ${x.was}` })), ...p.add.map((x) => ({ ...x, t: "New" }))].slice(0, 200).map((x) => <tr key={x.line}><td>{x.name}<small>{x.unit}</small></td><td>₹{x.mrp}</td><td>₹{x.price}</td><td>{x.t}</td></tr>)}</tbody></table></div>}
      {changes > 200 && <p className="mute">Showing the first 200. All {changes} will be saved.</p>}
      <div className="stepsrow">{changes > 0 && <button className="btn" disabled={busy} onClick={() => file && send(file, true)}>{busy ? "Saving…" : `3. Save ${n(changes, "product")}`}</button>}<button className="btn ghost" disabled={busy} onClick={() => { setP(null); setFile(null); }}>Cancel</button></div></div>}
  </section>;
}
