import type { Hours } from "./hours";
export type Corner = { id: number; slug: string; name: string; city: string; pins: string; aliases: string; lat: number; lng: number; radius_m: number; status: "live" | "soon"; demo: number };
export type Store = { id: number; corner_id: number; slug: string; name: string; cat: string; tagline: string; color: string; photo: string | null; paused: number; lat: number | null; lng: number | null } & Hours;
export type Product = { id: number; store_id: number; cat: string; sub: string; name: string; unit: string; mrp: number; price: number; art: string; color: string; photo: string | null; in_stock: number; store_name: string; store_slug: string; paused: number; master_id: string | null; options?: Product[];
  /** "Opens 10 am tomorrow" while the shop is shut. It can still be ordered for then. */
  later?: string | null } & Hours;
export type OrderStatus = "placed" | "packing" | "on_the_way" | "delivered" | "cancelled";
export type PartStatus = "new" | "accepted" | "ready" | "picked" | "rejected";
export type Order = { id: number; code: string; customer: string; corner_id: number; name: string; phone: string; address: string; note: string; pay: "cash" | "upi"; subtotal: number; fee: number; total: number; status: OrderStatus; otp: string; otp_tries: number; slot: string; runner_id: number | null; created_at: number; delivered_at: number | null; paid_at: number | null; paid_how: "cash" | "upi" | "razorpay" | null; paid_ref: string | null; matched_at: number | null; rzp_order: string | null; refund_due: number; refunded_at: number | null; lat: number | null; lng: number | null };
export type Item = { id: number; order_store_id: number; product_id: number; name: string; unit: string; art: string; color: string; photo: string | null; price: number; qty: number; ok: number; print?: { id: number; name: string; pages: string; total: number; note: string; ready: boolean } | null };
export type Part = { id: number; order_id: number; store_id: number; status: PartStatus; subtotal: number; store_name: string; store_color: string; items: Item[] };
export type Result = { ok: true; code?: string } | { ok: false; error: string };
