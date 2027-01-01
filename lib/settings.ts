import { all, run } from "./db";
/** Business details the admin fills in on the Settings page. Keys and passwords never go here: they stay in the server environment. */
export const FIELDS = ["payee", "upi", "business", "address", "phone", "email"] as const;
export type Settings = Record<(typeof FIELDS)[number], string>;
export function settings(): Settings {
  const s = { payee: "RelyTask Solutions", upi: "", business: "", address: "", phone: "", email: "" };
  for (const r of all<{ key: keyof Settings; value: string }>("SELECT key,value FROM settings")) if (r.key in s) s[r.key] = r.value;
  return s;
}
export function saveSettings(s: Partial<Settings>) {
  for (const k of FIELDS) if (s[k] !== undefined) run("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", k, s[k]!);
}
export const upiOk = (id: string) => /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9]{1,30}$/.test(id);
/** The text inside a UPI QR: scanning it fills in who, how much and the order number. */
export function upiLink(s: Settings, amount: number, note: string) {
  if (!upiOk(s.upi)) return null;
  return upiTo(s.upi, s.payee, amount, note);
}
export const upiTo = (id: string, name: string, amount: number, note: string) => `upi://pay?pa=${encodeURIComponent(id)}&pn=${encodeURIComponent(name)}&am=${amount}.00&cu=INR&tn=${encodeURIComponent(note)}`;
