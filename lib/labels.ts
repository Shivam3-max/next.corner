export const STATUS = { placed: "Placed", packing: "Packing", on_the_way: "On the way", delivered: "Delivered", cancelled: "Cancelled" } as const;
export const PART = { new: "Waiting", accepted: "Packing", ready: "Ready", picked: "Picked up", rejected: "Not available" } as const;
