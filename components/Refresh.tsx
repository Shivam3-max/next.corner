"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export default function Refresh({ every }: { every: number }) {
  const r = useRouter();
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) r.refresh(); }, every); return () => clearInterval(t); }, [r, every]);
  return null;
}
