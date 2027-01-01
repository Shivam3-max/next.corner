import Desk from "@/components/Desk";
import { get } from "@/lib/db";
import { needStaff } from "@/lib/session";
export const metadata = { title: "Runner" };
export default async function L({ children }: { children: React.ReactNode }) { const s = await needStaff("runner"); return <Desk title={get<{ name: string }>("SELECT name FROM runners WHERE id=?", s.ref_id)!.name} links={[["/runner", "Trips"], ["/runner/day", "My day"]]}>{children}</Desk>; }
