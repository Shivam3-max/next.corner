"use client";
import { useState } from "react";
import { rupees } from "@/lib/config";
type Row = { label: string; value: number; extra?: string };
const show = (v: number, money: boolean) => (money ? rupees(v) : v.toLocaleString("en-IN"));
/** Columns over time. Point at, or Tab to, a column to read it. The table below holds the same numbers. */
export function Columns({ title, rows, money = false, every }: { title: string; rows: Row[]; money?: boolean; every: number }) {
  const [at, setAt] = useState<number | null>(null), top = Math.max(1, ...rows.map((r) => r.value)), total = rows.reduce((t, r) => t + r.value, 0), r = at === null ? null : rows[at];
  return <figure className="chart card"><figcaption><b>{title}</b><span aria-live="polite">{r ? `${r.label}: ${show(r.value, money)}${r.extra ? `, ${r.extra}` : ""}` : `Highest ${show(Math.max(0, ...rows.map((x) => x.value)), money)}`}</span></figcaption>
    {total ? <div className="cols" onMouseLeave={() => setAt(null)}>{rows.map((x, i) => <button type="button" key={x.label} aria-label={`${x.label}: ${show(x.value, money)}`} className={at === i ? "on" : ""} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)}><i style={{ height: `${x.value ? Math.max(2, (x.value / top) * 100) : 0}%` }} />{i % every === 0 && <small>{x.label}</small>}</button>)}</div> : <p className="lane0">Nothing in these dates yet.</p>}
    {total > 0 && <details><summary>See as a table</summary><div className="tablewrap"><table><tbody>{rows.filter((x) => x.value).map((x) => <tr key={x.label}><td>{x.label}</td><td>{show(x.value, money)}</td><td>{x.extra}</td></tr>)}</tbody></table></div></details>}</figure>;
}
/** A ranked list with a bar behind each name. */
export function Ranks({ rows, money = false, none }: { rows: (Row & { sub?: string })[]; money?: boolean; none: string }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="lane0">{none}</p>;
  return <ol className="ranks">{rows.map((r, i) => <li key={r.label + i}><span><b>{r.label}</b>{r.sub && <small>{r.sub}</small>}</span><em>{show(r.value, money)}</em><i style={{ width: `${(r.value / top) * 100}%` }} /></li>)}</ol>;
}
