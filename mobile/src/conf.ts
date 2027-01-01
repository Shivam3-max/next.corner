import Constants from "expo-constants";
const x = (Constants.expoConfig?.extra ?? {}) as { variant?: string; site?: string; eas?: { projectId?: string } };
export const PARTNER = x.variant === "partner";
/** EXPO_PUBLIC_SITE points a test build at another address. */
export const SITE = process.env.EXPO_PUBLIC_SITE ?? x.site ?? "https://nextcorner.in";
export const HOME = PARTNER ? "/work" : "/";
export const AGENT = `NextCornerApp/${PARTNER ? "partner" : "shopper"}`;
export const PROJECT = x.eas?.projectId;
export const BRAND = PARTNER ? "#171b3a" : "#2b3ff2";
/** Only our own pages, never an outside address. */
export const inside = (u: unknown): string | null => {
  if (typeof u !== "string") return null;
  // nextcorner://orders means the same page as https://nextcorner.in/orders
  const own = u.match(/^nextcorner(?:partner)?:\/\/\/?(.*)$/);
  const p = own ? "/" + own[1] : u.startsWith(SITE + "/") ? u.slice(SITE.length) : u.startsWith("/") ? u : null;
  return p && /^\/(?![/\\])/.test(p) ? p : null;
};
