import CheckoutForm from "@/components/CheckoutForm";
import { deliverySlot } from "@/lib/hours";
import { get } from "@/lib/db";
import { placeLine } from "@/lib/pins";
import { mapConf, otpRequired } from "@/lib/services";
import { needCorner, shopper } from "@/lib/session";
/** "Chandigarh 160023" when the Corner has one pin code. */
const areaOf = (c: { city: string; pins: string }) => { const p = JSON.parse(c.pins) as string[]; return p.length === 1 && placeLine(p[0]) ? `${c.city} ${p[0]}` : c.city; };
export const metadata = { title: "Checkout" };
export default async function Page() {
  const c = await needCorner();
  const last = get<{ name: string; phone: string; address: string; lat: number | null; lng: number | null }>("SELECT name,phone,address,lat,lng FROM orders WHERE customer=? AND corner_id=? ORDER BY id DESC LIMIT 1", (await shopper()) ?? "", c.id);
  return <CheckoutForm near={{ lat: c.lat, lng: c.lng }} map={c.demo ? null : mapConf()} corner={c.name} city={areaOf(c)} slot={deliverySlot()} last={last ?? null} otp={otpRequired() && !c.demo} />;
}
