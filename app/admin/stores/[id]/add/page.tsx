import Link from "next/link";
import { notFound } from "next/navigation";
import Catalogue from "@/components/Catalogue";
import { listedIds } from "@/lib/ready";
import { get } from "@/lib/db";
import { needStaff } from "@/lib/session";
export const metadata = { title: "Choose products" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await needStaff("admin");
  const s = get<{ id: number; name: string; cat: string }>("SELECT id,name,cat FROM stores WHERE id=?", Number((await params).id) || 0);
  if (!s) notFound();
  return <><p className="crumb"><Link href={`/admin/stores/${s.id}`}>{s.name}</Link></p><Catalogue storeId={s.id} cat={s.cat} listed={listedIds(s.id)} back={`/admin/stores/${s.id}`} /></>;
}
