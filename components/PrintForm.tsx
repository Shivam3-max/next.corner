"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { choosePrint, forgetPrint } from "@/lib/actions";
import { rupees } from "@/lib/config";
import { FINISHES, FINISH_KEYS, INKS, INK_KEYS, MAX_COPIES, MAX_FILE, MAX_PICTURES, PAPERS, PAPER_KEYS, SIZES, SIZE_KEYS, START_OPTS, countPages, priceOf, readOpts, type PrintOpts } from "@/lib/print";
import type { PrintShop } from "@/lib/prints";
import { useBag } from "./Bag";
import Icon from "./Icons";
import { shrink } from "./PhotoButton";

type Draft = { id: number; name: string; pages: number; storeId: number | null; opts: PrintOpts };
type Row = readonly [string, string];
/** A row of choices. What no shop here offers is left out. */
function Pick<K extends string>({ title, keys, all, now, set }: { title: string; keys: K[]; all: Record<K, Row>; now: K; set: (k: K) => void }) {
  return <fieldset className="picks"><legend>{title}</legend><div>{keys.map((k) => <label key={k} className={now === k ? "on" : ""}><input type="radio" name={title} checked={now === k} onChange={() => set(k)} /><span><b>{all[k][0]}</b><small>{all[k][1]}</small></span></label>)}</div></fieldset>;
}
export default function PrintForm({ shops, draft, lost }: { shops: PrintShop[]; draft: Draft | null; lost: number }) {
  const [job, setJob] = useState(draft), [o, setO] = useState<PrintOpts>(draft?.opts ?? START_OPTS), [shop, setShop] = useState<number | null>(draft?.storeId ?? null);
  const [some, setSome] = useState(!!draft?.opts.pages), [busy, setBusy] = useState<"" | "file" | "bag">(""), [err, setErr] = useState(""), { bag, ready, set, setOpen } = useBag(), r = useRouter(), box = useRef<HTMLInputElement>(null);
  const put = (x: Partial<PrintOpts>) => { setO({ ...o, ...x }); setErr(""); };
  // A file opened from the Bag that has since expired must not stay in the Bag.
  const checked = useRef(false);
  useEffect(() => { if (!ready || checked.current) return; checked.current = true; if (lost && bag[-lost]) { set(bag[-lost].p, 0); setErr("We no longer have that file, so it is out of your Bag. Please send it again."); } }, [ready, lost, bag, set]);

  async function send(files: FileList | null) {
    const list = [...(files ?? [])]; if (!list.length) return;
    setErr("");
    if (list.length > MAX_PICTURES) return setErr(`Send up to ${MAX_PICTURES} photos at a time.`);
    setBusy("file");
    try {
      const fd = new FormData(); let size = 0;
      for (const f of list) { const b = f.type.startsWith("image/") && f.size > 1_500_000 ? await shrink(f, 2400) : f; size += b.size; fd.append("file", b, f.name); }
      if (size > MAX_FILE) { setErr("This is too big. Keep it under 20 MB."); setBusy(""); return; }
      const x = await fetch("/print-file", { method: "POST", body: fd }), d = (await x.json().catch(() => ({ error: "The file didn't arrive. Please try again." }))) as { id: number; pages: number; name: string; error?: string };
      if (!x.ok || d.error) setErr(d.error ?? "The file didn't arrive. Please try again.");
      else {
        if (job) drop(job.id);
        setJob({ id: d.id, name: d.name, pages: d.pages, storeId: null, opts: o }); setSome(false); setO({ ...o, pages: "" });
        history.replaceState(null, "", "/print?job=" + d.id);
      }
    } catch { setErr("No connection. Check your internet and try again."); }
    setBusy("");
  }
  const drop = (id: number) => { if (bag[-id]) set(bag[-id].p, 0); forgetPrint(id).catch(() => {}); };
  const other = () => { if (job) drop(job.id); setJob(null); setErr(""); history.replaceState(null, "", "/print"); };

  if (!job) return <div className="printpage"><h1 className="h1">Print</h1><p className="mute lead">Send your file. A shop in your Corner prints it, and your Runner brings it with the rest of your Bag.</p>
    <label className={"dropfile" + (busy ? " busy" : "")} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) send(e.dataTransfer.files); }}>
      <Icon n="print" s={40} /><b>{busy ? "Sending your file…" : "Choose a PDF or photos"}</b><small>Up to 20 MB, or {MAX_PICTURES} photos. Each photo becomes one page.</small><span className="btn" aria-hidden="true">{busy ? "Please wait…" : "Choose a file"}</span>
      <input ref={box} type="file" multiple disabled={!!busy} accept="application/pdf,image/jpeg,image/png,image/webp" aria-label="Choose a PDF or photos" onChange={(e) => { send(e.currentTarget.files); e.currentTarget.value = ""; }} /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <div className="how3"><div><b>Need a photocopy?</b><p>Take a clear photo of the page in good light and send it here.</p></div><div><b>Have a Word file?</b><p>Open it, choose Save as or Export, pick PDF, then send that.</p></div><div><b>Your file stays private</b><p>Only you and the shop that prints it can open it. We delete it two days after delivery.</p></div></div></div>;

  const open = shops.filter((s) => !s.closed), offers = (f: (s: PrintShop) => boolean) => open.some(f), n = some ? countPages(o.pages || "x", job.pages) : job.pages;
  const clean = readOpts({ ...o, pages: some ? o.pages || "x" : "" }, job.pages), good = typeof clean === "string" ? null : clean;
  const quotes = open.map((s) => ({ s, p: good ? priceOf(s.rates, good, job.pages) : null })).sort((a, b) => Number(!!b.p?.ok) - Number(!!a.p?.ok) || Number(!!a.s.later) - Number(!!b.s.later) || (a.p?.ok && b.p?.ok ? a.p.total - b.p.total : 0));
  const chosen = quotes.find((q) => q.s.id === shop && q.p?.ok) ?? quotes.find((q) => q.p?.ok), price = chosen?.p?.ok ? chosen.p : null, inBag = !!bag[-job.id];
  async function add() {
    if (!chosen || !good || !job) return; setBusy("bag"); setErr("");
    try { const x = await choosePrint(job.id, chosen.s.id, good); if (x.ok) { set(x.line, 1); setOpen(true); r.replace("/print"); setJob(null); setO(START_OPTS); setSome(false); setShop(null); } else setErr(x.error); }
    catch { setErr("No connection. Check your internet and try again."); }
    setBusy("");
  }
  return <div className="checkout printpage"><div><h1 className="h1">Print</h1>
    <section className="card printfile"><Icon n="print" s={28} /><span className="grow"><b>{job.name}</b><small>{job.pages} page{job.pages === 1 ? "" : "s"} · <a href={`/print-file/${job.id}`} target="_blank" rel="noreferrer">Look at it</a></small></span><button className="btn ghost sm" type="button" onClick={other}>Change file</button></section>
    <section className="card">
      <Pick title="Ink" keys={INK_KEYS.filter((i) => offers((s) => SIZE_KEYS.some((z) => s.rates.page[z][i] !== null)))} all={INKS} now={o.ink} set={(ink) => put({ ink })} />
      <Pick title="Page size" keys={SIZE_KEYS.filter((z) => offers((s) => INK_KEYS.some((i) => s.rates.page[z][i] !== null)))} all={SIZES} now={o.size} set={(size) => put({ size })} />
      <div className="two"><div><b className="lab">Copies</b><span className="stepper big"><button type="button" aria-label="One copy less" disabled={o.copies < 2} onClick={() => put({ copies: o.copies - 1 })}>−</button><input aria-label="Copies" inputMode="numeric" value={o.copies || ""} onChange={(e) => put({ copies: Math.min(MAX_COPIES, Number(e.target.value.replace(/\D/g, ""))) })} onBlur={() => { if (!o.copies) put({ copies: 1 }); }} /><button type="button" aria-label="One copy more" disabled={o.copies >= MAX_COPIES} onClick={() => put({ copies: o.copies + 1 })}>+</button></span></div>
        {job.pages > 1 && <div><b className="lab">Which pages</b><div className="seg duo2"><button type="button" aria-pressed={!some} className={some ? "" : "on"} onClick={() => setSome(false)}>All {job.pages}</button><button type="button" aria-pressed={some} className={some ? "on" : ""} onClick={() => setSome(true)}>Some</button></div></div>}</div>
      {some && <label>Page numbers<input value={o.pages} onChange={(e) => put({ pages: e.target.value })} placeholder="1-3, 5" maxLength={200} aria-invalid={!!o.pages && n === null} /></label>}
      {some && o.pages && n === null && <p className="err">Write pages like 1-3, 5. This file has {job.pages} pages.</p>}
      {(n ?? job.pages) > 1 && offers((s) => s.rates.both) && <div className="gap"><b className="lab">Sides</b><div className="seg duo2"><button type="button" aria-pressed={!o.both} className={o.both ? "" : "on"} onClick={() => put({ both: false })}>One side</button><button type="button" aria-pressed={o.both} className={o.both ? "on" : ""} onClick={() => put({ both: true })}>Both sides</button></div></div>}
    </section>
    <section className="card">
      <Pick title="Paper" keys={PAPER_KEYS.filter((p) => p === "plain" || offers((s) => s.rates.paper[p] !== null))} all={PAPERS} now={o.paper} set={(paper) => put({ paper })} />
      <Pick title="Finish" keys={FINISH_KEYS.filter((f) => f === "none" || offers((s) => s.rates.finish[f] !== null))} all={FINISHES} now={o.finish} set={(finish) => put({ finish })} />
      <label>Note for the shop (optional)<input value={o.note} maxLength={200} onChange={(e) => put({ note: e.target.value })} placeholder="First page in colour, please call if unclear" /></label></section></div>
    <aside className="card"><h2>{open.length > 1 ? "Who prints it" : "Your print"}</h2>
      {open.length > 1 ? <div className="whoprints">{quotes.map(({ s, p }) => <label key={s.id} className={chosen?.s.id === s.id ? "on" : p?.ok ? "" : "no"}><input type="radio" name="shop" disabled={!p?.ok} checked={chosen?.s.id === s.id} onChange={() => setShop(s.id)} /><span className="grow"><b>{s.name}</b><small>{p && !p.ok ? p.why : s.later ?? "Can do all of this"}</small></span>{p?.ok && <b>{rupees(p.total)}</b>}</label>)}</div>
        : <p className="mute">Printed by {open[0]?.name}{open[0]?.later ? `. ${open[0].later}` : ""}</p>}
      {typeof clean === "string" && !(some && !o.pages) && <p className="err" role="alert">{clean}</p>}
      {good && !price && <p className="note warn">{open.length === 1 && quotes[0].p && !quotes[0].p.ok ? `${quotes[0].p.why}.` : "No shop here does all of this together."} Try another paper, size or finish.</p>}
      {price && <dl>{price.lines.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v ? rupees(v) : "Free"}</dd></div>)}<div className="sum"><dt>Printing</dt><dd>{rupees(price.total)}</dd></div></dl>}
      {good && (n ?? 0) * good.copies > 50 && <p className="mute">A job this size takes the shop a while to print, so delivery can take longer.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn wide" type="button" disabled={!price || !!busy} onClick={add}>{busy === "bag" ? "Please wait…" : inBag ? "Update my Bag" : "Add to Bag"}{price && !busy ? ` · ${rupees(price.total)}` : ""}</button>
      <p className="mute fine">Print only what you have the right to copy. Read our <Link href="/help/terms">terms</Link>.</p></aside></div>;
}
