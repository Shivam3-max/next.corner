"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/lib/actions";
import Logo from "./Logo";
export default function Desk({ title, links, note, children }: { title: string; links: [string, string][]; note?: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  return <><header className="top desk"><div className="wrap topin"><Logo /><b className="desktitle">{title}</b><form action={logout}><button className="btn ghost sm">Sign out</button></form></div>{links.length > 1 && <nav className="wrap desknav">{links.map(([h, n]) => <Link key={h} href={h} className={path === h ? "on" : ""}>{n}</Link>)}</nav>}</header><main className="wrap page">{note}{children}</main></>;
}
