import Link from "next/link";
import type { Service } from "@/lib/offers";
import Icon from "./Icons";
/** One wide card per service, with a small drawing of what you get. */
export default function Services({ list, title = true }: { list: Service[]; title?: boolean }) {
  return !list.length ? null : <section>{title && <div className="shead"><h2>Services</h2></div>}<div className="services">{list.map((s) => <Link key={s.key} href={s.href} className={"service " + s.key}>
    <span className="sheets" aria-hidden="true"><i /><i /><i><u /><u /><u /><u /></i></span>
    <span className="grow"><b>{s.name}</b><small>{s.text}</small><em>{s.price}</em></span><Icon n="right" s={20} /></Link>)}</div></section>;
}
