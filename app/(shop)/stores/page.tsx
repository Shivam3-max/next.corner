import StoreCard from "@/components/StoreCard";
import { storesIn } from "@/lib/data";
import { needCorner } from "@/lib/session";
export const metadata = { title: "Stores" };
export default async function Page() {
  const c = await needCorner(), stores = storesIn(c.id);
  return <><h1 className="h1">{stores.length} stores in the {c.name}</h1><p className="mute lead">{c.demo ? "Made-up shops, to show how a Corner works." : "Real neighbourhood shops, delivering together."}</p><div className="storegrid">{stores.map((s) => <StoreCard key={s.id} s={s} full />)}</div></>;
}
