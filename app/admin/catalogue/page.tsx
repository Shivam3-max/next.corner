import Link from "next/link";
import Catalogue from "@/components/Catalogue";
import { all } from "@/lib/db";
import { needTeam, sideSql, viewOf } from "@/lib/session";
export const metadata = { title: "Catalogue" };
export default async function Page() {
  const v = await viewOf(await needTeam("shops"));
  const shops = all<{ id: number; name: string; n: number }>("SELECT s.id,s.name,(SELECT count(*) FROM products p WHERE p.store_id=s.id) n FROM stores s WHERE " + sideSql("s.corner_id", v) + " ORDER BY n,s.id");
  return <><section className="card"><h2>List products in a shop</h2><p className="mute">Shops with the fewest products come first.</p><nav className="chips wrapc">{shops.map((s) => <Link key={s.id} href={`/admin/stores/${s.id}/add`}>{s.name} · {s.n}</Link>)}</nav></section><Catalogue /></>;
}
