import Link from "next/link";
import { notFound } from "next/navigation";
import ShopProducts from "@/components/ShopProducts";
import { StoreSpot } from "@/components/SavedSpots";
import { get } from "@/lib/db";
import { spot } from "@/lib/geo";
import { mapConf } from "@/lib/services";
import { needStaff } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await needStaff("admin");
  const s = get<{ id: number; name: string; lat: number | null; lng: number | null; clat: number; clng: number }>("SELECT s.id,s.name,s.lat,s.lng,c.lat clat,c.lng clng FROM stores s JOIN corners c ON c.id=s.corner_id WHERE s.id=?", Number((await params).id));
  if (!s) notFound();
  return <><p className="crumb"><Link href="/admin/growth">Shops and Corners</Link></p><StoreSpot id={s.id} at={spot(s.lat, s.lng)} near={{ lat: s.clat, lng: s.clng }} conf={mapConf()} /><ShopProducts storeId={s.id} title={s.name} addHref={`/admin/stores/${s.id}/add`} /></>;
}
