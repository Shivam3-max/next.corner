import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
/** Lets nextcorner.in links open in the iPhone apps. Needs the Apple team ID. */
export function GET() {
  const t = process.env.APPLE_TEAM_ID;
  return NextResponse.json({ applinks: { details: t ? [
    { appIDs: [`${t}.in.nextcorner.partner`], components: ["/store", "/store/*", "/runner", "/runner/*", "/work"].map((p) => ({ "/": p })) },
    { appIDs: [`${t}.in.nextcorner.shop`], components: [...["/admin*", "/login", "/store", "/store/*", "/runner*", "/work", "/api/*", "/pitch", "/receipt/*"].map((p) => ({ "/": p, exclude: true })), { "/": "/*" }] },
  ] : [] } });
}
