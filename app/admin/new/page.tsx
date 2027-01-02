import Link from "next/link";
import { StartShop } from "@/components/FieldForms";
import { CATEGORIES } from "@/lib/catalog";
import { all } from "@/lib/db";
import { needTeam } from "@/lib/session";
import { leadsFor } from "@/lib/staffing";
export const metadata = { title: "Start a shop" };
export default async function Page({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const me = await needTeam("onboard"), id = Number((await searchParams).lead) || 0, l = id ? leadsFor(me, `l.id=${id} AND l.status<>'joined'`)[0] : undefined;
  const corners = all<{ id: number; name: string; city: string }>("SELECT id,name,city FROM corners WHERE demo=0 ORDER BY id").filter((c) => me.inCorner(c.id));
  return <><p className="crumb"><Link href="/admin/leads">Leads</Link></p><h1 className="h1">Start a shop</h1><p className="mute lead">Do this with the shopkeeper. Next you add the hours, products, location and fee, then send the request.</p>{!corners.length && <p className="note warn">There is no Corner to add shops to yet. Ask the owner to plan one first.</p>}<StartShop corners={corners.map((c) => ({ id: c.id, name: c.name, city: c.city }))} cats={CATEGORIES.map((c) => ({ key: c.key, name: c.name }))} lead={l && { id: l.id, cornerId: l.corner_id ?? 0, shop: l.shop, owner: l.owner, phone: l.phone, cat: l.cat, address: l.address }} /></>;
}
