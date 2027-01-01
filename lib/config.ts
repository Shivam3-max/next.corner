// Business rules in one place. All money is whole rupees.
export const RULES = {
  minBag: 99,
  freeDeliveryFrom: 199,
  deliveryFee: 15,
  /** What a shop pays for its Spot, and how many months one payment covers. */
  storeFee: 1999,
  storeFeeMonths: 1,
  storePerOrder: 20,
  runnerMonthlyCost: 35000,
  openHour: 8,
  closeHour: 22,
  lateAcceptMs: 2 * 60 * 1000,
  maxQty: 12,
};
export const feeFor = (subtotal: number) => (subtotal >= RULES.freeDeliveryFrom ? 0 : RULES.deliveryFee);

const istHour = (now: number) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(now));

export const LIVE_SLOT = "15–30 min";
export function deliverySlot(now = Date.now()) {
  const h = istHour(now);
  if (h >= RULES.openHour && h < RULES.closeHour) return { live: true, label: LIVE_SLOT };
  return { live: false, label: h < RULES.openHour ? "Today, 8–10 am" : "Tomorrow, 8–10 am" };
}
export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
