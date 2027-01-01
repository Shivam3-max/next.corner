import { markFeePaid, markOnline } from "@/lib/money";
import { webhookOk } from "@/lib/services";
/** Razorpay reports captured payments here, so a payment counts even if the shopper closes the page. */
export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET, body = await req.text();
  if (!secret || !webhookOk(body, req.headers.get("x-razorpay-signature") ?? "", secret)) return new Response("Not allowed", { status: 401 });
  const m = JSON.parse(body), p = m.payload?.payment?.entity;
  if (m.event === "payment.captured" && p?.order_id && !markOnline(p.order_id, p.id, p.amount) && !markFeePaid(p.order_id, p.id)) console.error("Razorpay payment did not match an order or a shop fee", p.order_id);
  return Response.json({ ok: true });
}
