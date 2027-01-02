/* Who works at NextCorner and what each person may do. No database here, so the rules are easy to test. */
export const PERMS = {
  orders: ["Orders", "See orders, cancel one, unlock a delivery code"],
  shops: ["Shops", "See every shop. Change details, hours, products and photos"],
  onboard: ["Bring in shops", "Keep leads, start a shop, set it up and take its fee"],
  approve: ["Approve shops", "Show a shop to shoppers, send it back or hide it"],
  fees: ["Shop fees", "See all shop fees and record a payment"],
  money: ["Money", "Pay shops, take in cash, check UPI and send refunds"],
  undo: ["Undo money entries", "Cancel a receipt or undo a payment"],
  corners: ["Corners and Runners", "Plan and open Corners, add Runners"],
  logins: ["Shop and Runner logins", "Give a new passcode, switch a login off"],
  customers: ["Customers", "See names, mobile numbers and what each one spends"],
  reports: ["Reports", "See sales, demand, shop and team results"],
  export: ["Download files", "Download lists this person can already see"],
} as const;
export type Perm = keyof typeof PERMS;
export const PERM_KEYS = Object.keys(PERMS) as Perm[];
export const JOBS = {
  head: { name: "Operations head", about: "Runs everything except the team, settings and history", perms: PERM_KEYS },
  manager: { name: "Corner Manager", about: "Runs the shops, orders and Runners of their Corners", perms: ["orders", "shops", "onboard", "approve", "fees", "corners", "logins", "reports"] },
  field: { name: "Field marketing", about: "Visits shops, sets them up and takes the fee", perms: ["onboard"] },
  accounts: { name: "Accounts", about: "Shop fees, daily payments to shops and refunds", perms: ["fees", "money", "undo", "reports", "export"] },
  support: { name: "Customer support", about: "Helps shoppers with orders", perms: ["orders", "customers"] },
  catalogue: { name: "Catalogue", about: "Keeps products, prices and photos right", perms: ["shops"] },
} as const satisfies Record<string, { name: string; about: string; perms: readonly Perm[] }>;
export type Job = keyof typeof JOBS;
export const isJob = (v: unknown): v is Job => typeof v === "string" && Object.hasOwn(JOBS, v);

export type TeamRow = { id: number; username: string; job: string | null; name: string | null; phone: string | null; perms: string | null; corners: string | null; target: number | null; must_change: number; off: number; seen_at: number | null };
const list = (t: string | null): unknown[] => { try { const v = JSON.parse(t ?? "null"); return Array.isArray(v) ? v : []; } catch { return []; } };
export const permsOf = (s: TeamRow) => (s.job === null ? PERM_KEYS : PERM_KEYS.filter((p) => list(s.perms).includes(p)));
/** null means every Corner, now and later. */
export const cornersOf = (s: TeamRow) => (s.job === null || s.corners === null ? null : list(s.corners).filter((n): n is number => Number.isInteger(n)));
export function meOf(s: TeamRow) {
  const perms = new Set<Perm>(permsOf(s)), corners = cornersOf(s);
  return { id: s.id, username: s.username, name: s.name || "Owner", job: s.job, jobName: isJob(s.job) ? JOBS[s.job].name : "Super admin", owner: s.job === null, target: s.target ?? 0, mustChange: !!s.must_change, corners,
    can: (p: Perm) => perms.has(p), inCorner: (id: number | null) => corners === null || (id !== null && corners.includes(id)) };
}
export type Me = ReturnType<typeof meOf>;
/** The first page this person can open. */
export const homeOf = (me: Me) => {
  if (me.can("orders")) return "/admin";
  const first = ([["onboard", "/admin/my"], ["money", "/admin/money"], ["fees", "/admin/fees"], ["shops", "/admin/growth"], ["approve", "/admin/growth"], ["corners", "/admin/growth"], ["reports", "/admin/reports"], ["customers", "/admin/customers"], ["logins", "/admin/team"]] as [Perm, string][]).find(([p]) => me.can(p));
  return first ? first[1] : "/passcode";
};
