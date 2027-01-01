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
    // Choosing a Corner, an aisle or dark mode changes the header's colour without changing the address, so watch the page itself.
    let last = "", t: ReturnType<typeof setTimeout> | undefined;
    const bar = () => {
      t = undefined;
      const base = getComputedStyle(document.body).backgroundColor, top = getComputedStyle(document.querySelector("header.top") ?? document.body).backgroundColor;
      const now = { path, base, colour: /rgba\(0, 0, 0, 0\)/.test(top) ? base : top, dark: document.documentElement.dataset.theme === "dark" }, key = JSON.stringify(now);
      if (key !== last) { last = key; tell("page", now); }
    };
    const soon = () => { t ??= setTimeout(bar, 450); }, o = new MutationObserver(soon);
    soon(); o.observe(document.documentElement, { subtree: true, childList: true, attributeFilter: ["data-theme", "style", "class"] });
    // Ask for alerts when they start to matter: after an order, or once staff are at their desk. Never on first open.
    if (k === "partner" ? /^\/(store|runner)/.test(path) : /^\/orders\/./.test(path)) tell("alerts");
    return () => { clearTimeout(t); o.disconnect(); };
  }, [path]);
  return null;
}
