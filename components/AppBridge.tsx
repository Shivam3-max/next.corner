"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { saveDevice } from "@/lib/actions";
import { appKind, hear, tell } from "@/lib/bridge";
/** Runs on every page. Does nothing in a browser; inside an app it keeps alerts, links and the status bar in step. */
export default function AppBridge() {
  const path = usePathname(), router = useRouter();
  useEffect(() => hear((d) => {
    if (d.t === "push" && typeof d.token === "string") { sessionStorage.setItem("nc_push", d.token); saveDevice(d.token, appKind()!).catch(() => {}); }
    if (d.t === "open" && typeof d.url === "string" && /^\/(?!\/)/.test(d.url)) router.push(d.url);
  }), [router]);
  useEffect(() => {
    const k = appKind(); if (!k) return;
    const bar = () => { const e = document.querySelector("header.top") ?? document.body, c = getComputedStyle(e).backgroundColor; tell("page", { path, base: getComputedStyle(document.body).backgroundColor, colour: /rgba\(0, 0, 0, 0\)/.test(c) ? getComputedStyle(document.body).backgroundColor : c, dark: document.documentElement.dataset.theme === "dark" }); };
    const t = setTimeout(bar, 450), o = new MutationObserver(() => setTimeout(bar, 400)); o.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    // Ask for alerts when they start to matter: after an order, or once staff are at their desk. Never on first open.
    if (k === "partner" ? /^\/(store|runner)/.test(path) : /^\/orders\/./.test(path)) tell("alerts");
    return () => { clearTimeout(t); o.disconnect(); };
  }, [path]);
  return null;
}
