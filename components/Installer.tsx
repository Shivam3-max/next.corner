"use client";
import { useEffect, useState } from "react";
import { Mark } from "./Logo";
type Prompt = Event & { prompt: () => Promise<void> };
export default function Installer() {
  const [ev, setEv] = useState<Prompt | null>(null), [ios, setIos] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator && location.hostname !== "localhost") navigator.serviceWorker.register("/sw.js");
    if (matchMedia("(display-mode: standalone)").matches || localStorage.getItem("nc_noinstall") || !matchMedia("(max-width: 760px)").matches) return;
    const h = (e: Event) => { e.preventDefault(); setEv(e as Prompt); };
    addEventListener("beforeinstallprompt", h);
    if (/iphone|ipad/i.test(navigator.userAgent)) setIos(true);
    return () => removeEventListener("beforeinstallprompt", h);
  }, []);
  if (!ev && !ios) return null;
  const hide = () => { localStorage.setItem("nc_noinstall", "1"); setEv(null); setIos(false); };
  return <aside className="install"><Mark size={38} /><span><b>Keep NextCorner on your phone</b><small>{ios ? "Tap Share, then Add to Home Screen" : "Opens like an app, no download store"}</small></span>
    {ev && <button className="btn" onClick={async () => { await ev.prompt(); hide(); }}>Add</button>}<button className="x" onClick={hide} aria-label="Dismiss">×</button></aside>;
}
