import Desk from "@/components/Desk";
import { get } from "@/lib/db";
import { needStaff } from "@/lib/session";
export const metadata = { title: "Store desk" };
export default async function L({ children }: { children: React.ReactNode }) {
  const s = await needStaff("store"), st = get<{ name: string; prints: number }>("SELECT name,prints FROM stores WHERE id=?", s.ref_id)!;
  return <Desk title={st.name} links={[["/store", "Orders"], ["/store/products", "Products"], ...(st.prints ? [["/store/print", "Printing"] as [string, string]] : []), ["/store/messages", "Messages"], ["/store/earnings", "Earnings"]]}>{children}</Desk>;
}
