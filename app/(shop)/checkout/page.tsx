import CheckoutForm from "@/components/CheckoutForm";
import { deliverySlot } from "@/lib/config";
import { get } from "@/lib/db";
import { otpRequired } from "@/lib/services";
import { needCorner, shopper } from "@/lib/session";
export const metadata = { title: "Checkout" };
export default async function Page() {
  const c = await needCorner();
  const last = get<{ name: string; phone: string; address: string }>("SELECT name,phone,address FROM orders WHERE customer=? AND corner_id=? ORDER BY id DESC LIMIT 1", (await shopper()) ?? "", c.id);
  return <CheckoutForm corner={c.name} city={c.city} slot={deliverySlot()} last={last ?? null} otp={otpRequired()} />;
}
