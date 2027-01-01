import { SavedList } from "@/components/Saved";
import { needCorner } from "@/lib/session";
export const metadata = { title: "Saved items" };
export default async function Page() { await needCorner(); return <><h1 className="h1">Saved items</h1><SavedList /></>; }
