"use client";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icons";
export function useDialog(close: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); ref.current?.querySelector<HTMLElement>("[data-first]")?.focus(); }, []);
  return { ref, onClose: close, onClick: (e: React.MouseEvent) => { if (e.target === ref.current) close(); } };
}
export function Sheet({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  return createPortal(<dialog className="sheet" {...useDialog(close)}><div className="sheetin"><div className="sheethead"><h2>{title}</h2><button className="x" onClick={close} aria-label="Close"><Icon n="close" /></button></div>{children}</div></dialog>, document.body);
}
