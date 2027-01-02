import { BagProvider } from "@/components/Bag";
import Shell from "@/components/Shell";
import { deliverySlot } from "@/lib/hours";
import { onSale } from "@/lib/data";
import { TABS, inTab } from "@/lib/home";
import { printFrom } from "@/lib/prints";
import { myCorner } from "@/lib/session";
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const c = await myCorner();
  if (!c) return children; // the home page shows the welcome screen; other pages redirect to it
  const s = deliverySlot(), items = onSale(c.id);
  const aisles = TABS.filter((t) => t.key === "all" || items.some((p) => inTab(t, p))).map((t) => t.key);
  return <BagProvider corner={c.slug}><Shell corner={c.name} slot={s.label} live={s.live} demo={!!c.demo} aisles={aisles} prints={printFrom(c.id) !== null}>{children}</Shell></BagProvider>;
}
