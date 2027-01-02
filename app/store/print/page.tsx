import { redirect } from "next/navigation";
import PrintPrices from "@/components/PrintPrices";
import { printState } from "@/lib/prints";
import { needStaff } from "@/lib/session";
export default async function Page() {
  const s = await needStaff("store"), p = printState(s.ref_id);
  if (!p.may) redirect("/store");
  return <><h1 className="h1">Printing</h1><p className="mute lead">Shoppers send a file, you print it and pack it like any other order. Check the file before you press Accept. Files are deleted two days after delivery. They are private, so please don't keep a copy on your computer.</p><PrintPrices storeId={s.ref_id} now={p.rates} off={p.off} /></>;
}
