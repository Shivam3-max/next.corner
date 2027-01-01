import Desk from "@/components/Desk";
import { needStaff } from "@/lib/session";
export const metadata = { title: "Admin" };
export default async function L({ children }: { children: React.ReactNode }) { await needStaff("admin"); return <Desk title="Corner Manager" links={[["/admin", "Today"], ["/admin/growth", "Shops and Corners"], ["/admin/catalogue", "Catalogue"], ["/admin/services", "Services"]]}>{children}</Desk>; }
