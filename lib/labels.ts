export const STATUS = { placed: "Placed", packing: "Packing", on_the_way: "On the way", delivered: "Delivered", cancelled: "Cancelled" } as const;
export const PART = { new: "Waiting", accepted: "Packing", ready: "Ready", picked: "Picked up", rejected: "Not available" } as const;
/** Shop fee state: words, then pill colour. */
export const FEE = { never: ["Not paid yet", "new"], waiting: ["Paid, starts when open", "delivered"], ok: ["Paid", "delivered"], soon: ["Ends soon", "packing"], over: ["Overdue", "packing"], closed: ["Closed, unpaid", "cancelled"] } as const;
export const PAID = { cash: "Cash", upi: "UPI to our scanner", razorpay: "Online" } as const;
