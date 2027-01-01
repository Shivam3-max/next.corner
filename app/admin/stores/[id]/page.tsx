import Link from "next/link";
import { notFound } from "next/navigation";
import ShopProducts from "@/components/ShopProducts";
import { get } from "@/lib/db";
import { needStaff } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await needStaff("admin");
  const s = get<{ id: number; name: string }>("SELECT id,name FROM stores WHERE id=?", Number((await params).id));
  if (!s) notFound();
  return <><p className="crumb"><Link href="/admin/growth">Shops and Corners</Link></p><ShopProducts storeId={s.id} title={s.name} addHref={`/admin/stores/${s.id}/add`} /></>;
}
