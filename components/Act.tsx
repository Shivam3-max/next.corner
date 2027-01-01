"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Result } from "@/lib/types";
/** A button that runs a server action, shows progress, and shows the error beside it. */
export default function Act({ run, children, kind = "", confirm }: { run: () => Promise<Result | void>; children: React.ReactNode; kind?: string; confirm?: string }) {
  const [busy, go] = useTransition(), [err, setErr] = useState(""), [sure, setSure] = useState(false), r = useRouter();
  const fire = () => go(async () => { setErr(""); try { const x = await run(); if (x && !x.ok) setErr(x.error); } catch { setErr("No connection. Try again."); } setSure(false); r.refresh(); });
  return <span className="act">{sure ? <><small>{confirm}</small><button className="btn sm ghost" onClick={() => setSure(false)}>No</button><button className="btn sm danger" disabled={busy} onClick={fire}>Yes</button></> : <button className={"btn " + kind} disabled={busy} onClick={() => (confirm ? setSure(true) : fire())}>{busy ? "…" : children}</button>}{err && <em className="err" role="alert">{err}</em>}</span>;
}
