import { notFound } from "next/navigation";
import Logo from "@/components/Logo";
import PrintButton from "@/components/PrintButton";
import { rupees } from "@/lib/config";
import { get } from "@/lib/db";
import { covers, day, receiptNo, type Fee } from "@/lib/money";
import { needTeam, reaches, staff, takesFee } from "@/lib/session";
import { settings } from "@/lib/settings";
export const metadata = { title: "Receipt", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const shop = await staff("store"), me = shop ? null : await needTeam();
  const f = get<Fee & { name: string; phone: string | null; corner: string; corner_id: number; created_by: number | null }>("SELECT f.*,s.name,s.phone,s.corner_id,s.created_by,c.name corner FROM store_fees f JOIN stores s ON s.id=f.store_id JOIN corners c ON c.id=s.corner_id WHERE f.id=?", Number((await params).id)), b = settings();
  if (!f || (shop && shop.ref_id !== f.store_id) || (me && !takesFee(me, f) && !(me.can("money") && reaches(me, f.corner_id)))) notFound();
  return <main className="receipt light"><header><Logo /><b>{receiptNo(f.id)}</b></header>{f.id < 0 && <p className="note warn">Demo receipt. No money was received.</p>}{f.voided_at && <p className="note warn">This receipt was cancelled.</p>}<h1>{rupees(f.amount)} received</h1><dl><div><dt>From</dt><dd>{f.name}, {f.corner}</dd></div><div><dt>Received by</dt><dd>{b.business || b.payee}</dd></div><div><dt>For</dt><dd>NextCorner shop fee</dd></div><div><dt>Covers</dt><dd>{covers(f)}</dd></div><div><dt>Paid by</dt><dd>{f.method === "cash" ? "Cash" : `Online, ref ${f.ref}`}</dd></div><div><dt>Date</dt><dd>{day(f.created_at)}</dd></div></dl><p className="mute">This is a payment receipt, not a GST tax invoice.{b.phone ? ` Questions? Call ${b.phone}.` : ""}</p><div className="noprint"><PrintButton /></div></main>;
}
