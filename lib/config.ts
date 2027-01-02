// Business rules in one place. All money is whole rupees.
export const RULES = {
  minBag: 99,
  /** The shopper pays this on every order. Shops pay nothing per order. */
  deliveryFee: 20,
  /** The flat price a shop pays for its Spot, and how many months one payment covers. */
  storeFee: 1999,
  storeFeeMonths: 1,
  /** Days after the fee ends before a shop closes to new orders. */
  feeGraceDays: 5,
  /** Most SMS codes sent in one hour, across all shoppers. */
  otpPerHour: 200,
  /** Most new shop accounts in one hour, to stop spam. */
  signupsPerHour: 60,
  runnerMonthlyCost: 35000,
  openHour: 8,
  closeHour: 22,
  lateAcceptMs: 2 * 60 * 1000,
  maxQty: 12,
};

export const LIVE_SLOT = "15–30 min";
export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
