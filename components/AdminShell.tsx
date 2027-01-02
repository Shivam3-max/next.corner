"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/lib/actions";
import Icon from "./Icons";
import Logo from "./Logo";
export type NavGroup = { name: string; links: { href: string; name: string; icon: string; n?: number }[] };
/** The office desk: a side menu on a computer, a sliding row on a phone. It holds only the pages this person may open. */
export default function AdminShell({ name, job, groups, children }: { name: string; job: string; groups: NavGroup[]; children: React.ReactNode }) {
  const path = usePathname(), on = (h: string) => (h === "/admin" ? path === h || path.startsWith("/admin/orders") : path.startsWith(h));
  return <div className="office"><header className="top desk"><div className="topin"><Logo /><form className="find" action="/admin/find" role="search"><input name="q" placeholder="Find an order, shop or mobile number" aria-label="Find anything" /><button className="btn sm ghost">Find</button></form><Link className="who" href="/passcode"><b>{name}</b><small>{job}</small></Link><form action={logout}><button className="btn ghost sm">Sign out</button></form></div></header>
    <div className="officebody"><nav className="side" aria-label="Admin">{groups.map((g) => <div key={g.name}><small>{g.name}</small>{g.links.map((l) => <Link key={l.href} href={l.href} className={on(l.href) ? "on" : ""} aria-current={on(l.href) ? "page" : undefined}><Icon n={l.icon} s={19} />{l.name}{!!l.n && <em>{l.n}</em>}</Link>)}</div>)}</nav><main className="page">{children}</main></div></div>;
}
