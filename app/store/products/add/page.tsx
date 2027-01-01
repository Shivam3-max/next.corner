import Link from "next/link";
import Catalogue from "@/components/Catalogue";
import { listedIds } from "@/lib/ready";
import { get } from "@/lib/db";
import { needStaff } from "@/lib/session";
export const metadata = { title: "Choose products" };
export default async function Page() {
  const s = await needStaff("store"), cat = get<{ cat: string }>("SELECT cat FROM stores WHERE id=?", s.ref_id)!.cat;
  return <><p className="crumb"><Link href="/store/products">Products</Link></p><Catalogue storeId={s.ref_id} cat={cat} listed={listedIds(s.ref_id)} back="/store/products" /></>;
}
