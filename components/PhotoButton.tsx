"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Result } from "@/lib/types";
/** Phone photos are often 5 to 10 MB. Shrinking them first keeps uploads quick on mobile data. */
export async function shrink(f: File, most = 1600): Promise<Blob> {
  try {
    const b = await createImageBitmap(f, { imageOrientation: "from-image" }), k = Math.min(1, most / Math.max(b.width, b.height));
    const c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    return (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.88))) ?? f;
  } catch { return f; }
}
export default function PhotoButton({ label, send, children, wide }: { label: string; send: (fd: FormData) => Promise<Result>; children: React.ReactNode; wide?: boolean }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), r = useRouter();
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget, f = input.files?.[0]; if (!f) return;
    setBusy(true); setErr("");
    try { const fd = new FormData(); fd.set("photo", await shrink(f), "photo"); const x = await send(fd); if (x.ok) r.refresh(); else setErr(x.error); }
    catch { setErr("The photo didn't upload. Check your internet and try again."); }
    input.value = ""; setBusy(false);
  };
  const input = <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={label} disabled={busy} onChange={pick} />;
  if (wide) return <><span className="btn ghost sm filebtn">{busy ? "Uploading…" : children}{input}</span>{err && <p className="err" role="alert">{err}</p>}</>;
  return <span className={"photobtn" + (busy ? " busy" : "")}>{children}<u aria-hidden>+</u>{input}{err && <em className="err" role="alert">{err}</em>}</span>;
}
