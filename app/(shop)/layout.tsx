import { BagProvider } from "@/components/Bag";
import Shell from "@/components/Shell";
import { deliverySlot } from "@/lib/config";
import { myCorner } from "@/lib/session";
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const c = await myCorner();
  if (!c) return children; // the home page shows the welcome screen; other pages redirect to it
  const s = deliverySlot();
  return <BagProvider corner={c.slug}><Shell corner={c.name} slot={s.label} live={s.live}>{children}</Shell></BagProvider>;
}
