import Link from "next/link";
import Icon from "@/components/Icons";
import PrintForm from "@/components/PrintForm";
import { draft, printShops } from "@/lib/prints";
import { needCorner, shopper } from "@/lib/session";
export const metadata = { title: "Print" };
export default async function Page({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const c = await needCorner(), shops = printShops(c.id), job = Number((await searchParams).job);
  if (!shops.some((s) => !s.closed)) return <div className="empty tall"><Icon n="print" s={48} /><b>{shops.length ? "Printing is closed right now" : "No shop prints here yet"}</b><p>{shops.length ? "Please try again later." : "We are looking for a print shop in your Corner."}</p><Link className="btn" href="/">Back to shopping</Link></div>;
  const d = job ? draft(job, await shopper()) : null;
  return <PrintForm key={d?.id ?? 0} shops={shops} draft={d} lost={job && !d ? job : 0} />;
}
