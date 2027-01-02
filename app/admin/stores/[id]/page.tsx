import Link from "next/link";
import { notFound } from "next/navigation";
import HoursForm from "@/components/HoursForm";
import { Listing } from "@/components/Listing";
import type { Hours } from "@/lib/hours";
import ShopProducts from "@/components/ShopProducts";
import { PayToForm } from "@/components/PayoutForms";
import { StoreSpot } from "@/components/SavedSpots";
import { get } from "@/lib/db";
import { spot } from "@/lib/geo";
import { payTo, payToShort } from "@/lib/money";
import { mapConf } from "@/lib/services";
import { needStaff } from "@/lib/session";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await needStaff("admin");
  const s = get<{ id: number; name: string; lat: number | null; lng: number | null; clat: number; clng: number } & Hours>("SELECT s.id,s.name,s.opens,s.closes,s.off_days,s.lat,s.lng,c.lat clat,c.lng clng FROM stores s JOIN corners c ON c.id=s.corner_id WHERE s.id=?", Number((await params).id));
  if (!s) notFound();
  return <><p className="crumb"><Link href="/admin/growth">Shops and Corners</Link></p><h1 className="h1">{s.name}</h1><Listing id={s.id} /><HoursForm storeId={s.id} now={{ opens: s.opens, closes: s.closes, off_days: s.off_days }} /><StoreSpot id={s.id} at={spot(s.lat, s.lng)} near={{ lat: s.clat, lng: s.clng }} conf={mapConf()} /><PayToForm storeId={s.id} saved={payToShort(payTo(s.id))} /><ShopProducts storeId={s.id} title={s.name} addHref={`/admin/stores/${s.id}/add`} /></>;
}
