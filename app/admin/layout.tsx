import Desk from "@/components/Desk";
import { needStaff } from "@/lib/session";
export const metadata = { title: "Admin" };
export default async function L({ children }: { children: React.ReactNode }) { await needStaff("admin"); return <Desk title="Super admin" links={[["/admin", "Today"], ["/admin/money", "Money"], ["/admin/fees", "Shop fees"], ["/admin/growth", "Shops and Corners"], ["/admin/catalogue", "Catalogue"], ["/admin/team", "Logins"], ["/admin/settings", "Settings"]]}>{children}</Desk>; }
