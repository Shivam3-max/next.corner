import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
/** Lets nextcorner.in links open in the Android apps. Google Play gives the fingerprints after the first upload. */
const app = (name: string, prints?: string) => (prints ? [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: name, sha256_cert_fingerprints: prints.split(",").map((x) => x.trim()) } }] : []);
export function GET() { return NextResponse.json([...app("in.nextcorner.shop", process.env.ANDROID_SHOPPER_SHA256), ...app("in.nextcorner.partner", process.env.ANDROID_PARTNER_SHA256)]); }
