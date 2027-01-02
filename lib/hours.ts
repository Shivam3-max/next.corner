import { LIVE_SLOT, RULES } from "./config";

/** A shop's own opening hours, in minutes after midnight, India time. Empty means our own hours, every day.
    `off_days` lists weekly holidays as digits: 0 is Sunday, 6 is Saturday. */
export type Hours = { opens: number | null; closes: number | null; off_days: string | null };
/** `label` is for now ("Tomorrow, 10 am–12 pm"). `dated` is kept with the order, so it still reads right the next day. */
export type Slot = { live: boolean; label: string; dated: string; ahead: number; from: number };

const DAY = 1440, NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEK = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d, name: NAMES[d] }));
const ist = (ms: number) => { const m = Math.floor(ms / 6e4) + 330; return { day: Math.floor(m / DAY), min: m % DAY }; };
const weekday = (day: number) => (day + 4) % 7; // day 0 was a Thursday
const isOff = (h: Hours, day: number) => !!h.off_days?.includes(String(weekday(day)));
/** The part of the day when the shop is open and we deliver. */
const span = (h: Hours) => [Math.max(h.opens ?? 0, RULES.openHour * 60), Math.min(h.closes ?? DAY, RULES.closeHour * 60)] as const;

const half = (m: number) => (m < 720 || m === DAY ? "am" : "pm");
const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? ":" + String(m % 60).padStart(2, "0") : ""}`;
export const timeText = (m: number) => `${clock(m)} ${half(m)}`;
const range = (a: number, b: number) => (half(a) === half(b) ? `${clock(a)}–${timeText(b)}` : `${timeText(a)}–${timeText(b)}`);

/** The first time every one of these shops can hand its bag to a Runner. Null when they never open together. */
export function slotFor(shops: Hours[], now = Date.now()): Slot | null {
  const t = ist(now), spans = [span({ opens: null, closes: null, off_days: null }), ...shops.map(span)];
  const from = Math.max(...spans.map((s) => s[0])), to = Math.min(...spans.map((s) => s[1]));
  if (from >= to) return null;
  for (let ahead = 0; ahead <= 7; ahead++) {
    const day = t.day + ahead;
    if (shops.some((h) => isOff(h, day)) || (!ahead && t.min >= to)) continue;
    if (!ahead && t.min >= from) return { live: true, label: LIVE_SLOT, dated: LIVE_SLOT, ahead, from };
    const when = range(from, Math.min(from + 120, to)), name = NAMES[weekday(day)];
    const date = new Date(day * 864e5).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });
    return { live: false, label: `${["Today", "Tomorrow"][ahead] ?? name}, ${when}`, dated: `${name.slice(0, 3)} ${date}, ${when}`, ahead, from };
  }
  return null;
}
export const deliverySlot = (now = Date.now()) => slotFor([], now)!;

/** "Opens 10 am tomorrow" when this shop can't make the next delivery, or null when it can. */
export function laterOf(h: Hours, now = Date.now()): string | null {
  const s = slotFor([h], now), base = deliverySlot(now);
  if (!s) return "Closed";
  if (s.live || (s.ahead === base.ahead && s.from === base.from && !base.live)) return null;
  return `Opens ${timeText(s.from)}${["", " tomorrow"][s.ahead] ?? " on " + NAMES[weekday(ist(now).day + s.ahead)]}`;
}
/** "Order before 6 pm", for a shop that is open now and closes earlier than we do. */
export function orderBefore(h: Hours, now = Date.now()): string | null {
  const end = span(h)[1];
  return end < RULES.closeHour * 60 && slotFor([h], now)?.live ? `Order before ${timeText(end)}` : null;
}
export function hoursText(h: Hours): string {
  const off = WEEK.filter((w) => h.off_days?.includes(String(w.d))).map((w) => w.name);
  return `${h.opens === null || h.closes === null ? `${RULES.openHour} am–${RULES.closeHour - 12} pm` : `${timeText(h.opens)}–${timeText(h.closes)}`}${off.length ? ", closed " + off.join(", ") : ", every day"}`;
}
const minutes = (v: string) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(v); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const timeValue = (m: number | null) => (m === null ? "" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
/** Checks what a shop typed. Returns the hours to save, or a sentence saying what is wrong. */
export function readHours(f: { opens: string; closes: string; off: number[] }): Hours | string {
  const off = [...new Set(Array.isArray(f.off) ? f.off.map(Number) : [])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (off.length > 6) return "Keep at least one day open.";
  const h: Hours = { opens: null, closes: null, off_days: off.length ? off.join("") : null };
  if (!f.opens && !f.closes) return h;
  h.opens = minutes(String(f.opens)); h.closes = minutes(String(f.closes));
  if (h.opens === null || h.closes === null) return "Enter both an opening and a closing time.";
  if (h.closes <= h.opens) return "The closing time must be after the opening time.";
  const [a, b] = span(h);
  if (b - a < 60) return `The shop must be open for at least an hour between ${RULES.openHour} am and ${RULES.closeHour - 12} pm, when we deliver.`;
  return h;
}
