"use client";
import { useEffect, useState } from "react";
import Icon from "./Icons";
type Mode = "light" | "dark" | "auto";
const apply = (m: Mode) => { const d = m === "dark" || (m === "auto" && matchMedia("(prefers-color-scheme: dark)").matches); document.documentElement.dataset.theme = d ? "dark" : "light"; };
const saved = (): Mode => { const v = localStorage.getItem("nc_theme"); return v === "light" || v === "dark" ? v : "auto"; };
export function ThemeWatch() {
  useEffect(() => { const m = matchMedia("(prefers-color-scheme: dark)"), f = () => apply(saved()); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return null;
}
export function ThemeQuick() {
  return <button className="round quick" aria-label="Switch between light and dark" onClick={() => { const n: Mode = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; localStorage.setItem("nc_theme", n); apply(n); }}><span className="whenlight"><Icon n="moon" /></span><span className="whendark"><Icon n="sun" /></span></button>;
}
export function ThemePicker() {
  const [m, setM] = useState<Mode>("auto");
  useEffect(() => setM(saved()), []);
  const pick = (v: Mode) => { localStorage.setItem("nc_theme", v); apply(v); setM(v); };
  return <div className="modes" role="radiogroup" aria-label="Appearance">{([["light", "sun", "Light"], ["dark", "moon", "Dark"], ["auto", "auto", "Same as phone"]] as const).map(([v, i, t]) => <button key={v} role="radio" aria-checked={m === v} className={m === v ? "on" : ""} onClick={() => pick(v)}><Icon n={i} />{t}</button>)}</div>;
}
