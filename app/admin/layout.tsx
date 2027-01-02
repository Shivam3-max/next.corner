import AdminShell, { type NavGroup } from "@/components/AdminShell";
import { DemoBar } from "@/components/Demo";
import { hasDemo } from "@/lib/demo";
import { todos } from "@/lib/reports";
import { needTeam, viewOf } from "@/lib/session";
import type { Perm } from "@/lib/team";
export const metadata = { title: "Admin" };
type L = [href: string, name: string, icon: string, perms: Perm[] | "owner", badge?: string[]];
const MENU: [string, L[]][] = [
  ["Work", [["/admin/my", "My day", "check", ["onboard"]], ["/admin", "Today", "receipt", ["orders"], ["late", "code"]], ["/admin/growth", "Shops", "store", ["shops", "approve", "corners"], ["approve"]], ["/admin/leads", "Leads", "phone", ["onboard"]]]],
  ["Money", [["/admin/money", "Money", "swap", ["money"], ["refund", "upi", "feecheck"]], ["/admin/fees", "Shop fees", "receipt", ["fees"], ["over"]]]],
  ["Data", [["/admin/reports", "Reports", "up", ["reports"]], ["/admin/customers", "Customers", "heart", ["customers"]]]],
  ["Set up", [["/admin/catalogue", "Catalogue", "grid", ["shops"]], ["/admin/people", "Team", "user", "owner"], ["/admin/team", "Shop logins", "phone", ["logins"]], ["/admin/history", "History", "auto", "owner"], ["/admin/settings", "Settings", "home", "owner"]]],
];
export default async function L({ children }: { children: React.ReactNode }) {
  const me = await needTeam(), v = await viewOf(me), todo = todos(v.ids, me.can);
  const groups: NavGroup[] = MENU.map(([name, links]) => ({ name, links: links.filter(([href, , , p]) => (p === "owner" ? me.owner : p.some(me.can) && !(me.owner && href === "/admin/my"))).map(([href, n, icon, , badge]) => ({ href, name: n, icon, n: todo.filter((t) => badge?.includes(t.key)).reduce((a, t) => a + t.n, 0) })) })).filter((g) => g.links.length);
  return <AdminShell name={me.name} job={me.jobName} groups={groups}>{me.owner && <DemoBar on={v.demo} has={hasDemo()} />}{children}</AdminShell>;
}
