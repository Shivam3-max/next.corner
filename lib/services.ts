import { createHmac, timingSafeEqual } from "node:crypto";
// Every outside service lives here. Each one is off until its keys are in the
// environment, so the platform runs fully in demo mode without any account.
const env = process.env;
const on = (...k: string[]) => k.every((x) => !!env[x]);

export const razorpayOn = () => on("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET");
/** Shop fees are our own income. Shoppers' money belongs partly to the shops, so it has its own switch:
    turn it on only when Razorpay has approved NextCorner for selling on behalf of shops. */
export const payOrdersOnline = () => razorpayOn() && env.RAZORPAY_SHOPPERS === "1";
export const razorpayLive = () => razorpayOn() && env.RAZORPAY_KEY_ID!.startsWith("rzp_live_") && on("RAZORPAY_WEBHOOK_SECRET");
export const services = () => [
  { key: "maps", name: "Google Maps, on screen", does: "Door point at checkout, live Runner map, shop and Corner maps", ready: on("GOOGLE_MAPS_BROWSER_KEY"), demo: "Distances, minutes and directions work without it" },
  { key: "geocode", name: "Google Maps, address search", does: "Finds a Corner from any typed address or live location", ready: on("GOOGLE_MAPS_SERVER_KEY"), demo: "All India pin codes and place names work without it" },
  { key: "otp", name: "MSG91 one-time codes", does: "Confirms mobile numbers before the first order", ready: on("MSG91_AUTH_KEY", "MSG91_OTP_TEMPLATE_ID"), demo: "Numbers are checked for format only" },
  { key: "whatsapp", name: "WhatsApp alerts", does: "Tells a store about a new order", ready: on("WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"), demo: "Stores see orders on their screen, with a sound" },
  { key: "razorpay", name: "Razorpay payments", does: "Shops pay their monthly fee online. Shoppers can too, once switched on", ready: razorpayOn(), demo: "Cash, or UPI to your scanner" },
];

const call = (url: string, init?: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(6000), cache: "no-store" });

export async function geocode(text: string): Promise<{ lat: number; lng: number } | null> {
  if (!on("GOOGLE_MAPS_SERVER_KEY")) return null;
  try {
    const q = new URLSearchParams({ address: text, components: "country:IN", key: env.GOOGLE_MAPS_SERVER_KEY! });
    const j = await (await call("https://maps.googleapis.com/maps/api/geocode/json?" + q)).json();
    return j.results?.[0]?.geometry?.location ?? null;
  } catch { return null; }
}

/** The pin code at a point, so someone outside every Corner can still be told which area they are in. */
export async function pinAt(lat: number, lng: number): Promise<string | null> {
  if (!on("GOOGLE_MAPS_SERVER_KEY")) return null;
  try {
    const q = new URLSearchParams({ latlng: `${lat},${lng}`, result_type: "postal_code", key: env.GOOGLE_MAPS_SERVER_KEY! });
    const j = await (await call("https://maps.googleapis.com/maps/api/geocode/json?" + q)).json();
    const p = (j.results?.[0]?.address_components as { types: string[]; long_name: string }[] | undefined)?.find((c) => c.types.includes("postal_code"))?.long_name;
    return p && /^\d{6}$/.test(p) ? p : null;
  } catch { return null; }
}
export type MapConf = { key: string; id: string } | null;
/** This key is visible to anyone using the site, as Google intends. Google must be told to accept it from nextcorner.in only.
    On a developer's computer, MAPS_TEST=1 shows Google's watermarked test map with no key. */
export const mapConf = (): MapConf => {
  if (on("GOOGLE_MAPS_BROWSER_KEY")) return { key: env.GOOGLE_MAPS_BROWSER_KEY!, id: env.GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID" };
  return env.MAPS_TEST === "1" && env.NODE_ENV !== "production" ? { key: "", id: "DEMO_MAP_ID" } : null;
};

const msg91 = () => on("MSG91_AUTH_KEY", "MSG91_OTP_TEMPLATE_ID");
/** On a developer's computer, OTP_TEST=1 prints the code in the server window instead of sending an SMS. Never works live. */
const otpTest = () => env.OTP_TEST === "1" && env.NODE_ENV !== "production";
export const otpRequired = () => msg91() || otpTest();
/** App Store and Google Play reviewers can't receive an Indian SMS, so one made-up number may have a fixed code. */
export const reviewCode = (phone: string) => (env.REVIEW_PHONE === phone && /^\d{6}$/.test(env.REVIEW_CODE ?? "") ? env.REVIEW_CODE! : null);
export async function sendOtp(phone: string, code: string) {
  if (reviewCode(phone)) return true;
  if (!msg91() && otpTest()) { console.log("Test code for this order:", code); return true; }
  const q = new URLSearchParams({ template_id: env.MSG91_OTP_TEMPLATE_ID!, mobile: "91" + phone, otp: code });
  try {
    const r = await call("https://control.msg91.com/api/v5/otp?" + q, { method: "POST", headers: { authkey: env.MSG91_AUTH_KEY! } });
    return r.ok && (await r.json()).type === "success";
  } catch { return false; }
}

export async function alertStore(phone: string | null, orderCode: string) {
  if (!phone || !on("WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID")) return;
  try {
    const r = await call(`https://graph.facebook.com/v23.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: "Bearer " + env.WHATSAPP_TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: "91" + phone, type: "template", template: { name: env.WHATSAPP_ORDER_TEMPLATE || "new_order_alert", language: { code: "en" }, components: [{ type: "body", parameters: [{ type: "text", text: orderCode }] }] } }),
    });
    if (!r.ok) console.error("WhatsApp alert failed", r.status);
  } catch { console.error("WhatsApp alert failed"); }
}

/** Opens a payment at Razorpay for one order. Amounts there are in paise. */
export async function razorpayOrder(amount: number, code: string): Promise<string | null> {
  try {
    const r = await call("https://api.razorpay.com/v1/orders", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET).toString("base64") }, body: JSON.stringify({ amount: amount * 100, currency: "INR", receipt: code }) });
    if (!r.ok) { console.error("Razorpay order failed", r.status); return null; }
    return (await r.json()).id ?? null;
  } catch { console.error("Razorpay order failed"); return null; }
}
/** Razorpay signs the whole message body with the webhook secret. */
export function webhookOk(body: string, signature: string, secret: string) {
  const want = createHmac("sha256", secret).update(body).digest(), got = Buffer.from(signature, "hex");
  return got.length === want.length && timingSafeEqual(want, got);
}

/** Razorpay signs "<order id>|<payment id>" with the key secret. */
export function paymentSignatureOk(orderId: string, paymentId: string, signature: string, secret: string) {
  const want = createHmac("sha256", secret).update(orderId + "|" + paymentId).digest();
  const got = Buffer.from(signature, "hex");
  return got.length === want.length && timingSafeEqual(want, got);
}
