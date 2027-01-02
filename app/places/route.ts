import { NextResponse } from "next/server";
import { get } from "@/lib/db";
import { suggest } from "@/lib/pins";
/** Place names and pin codes as someone types. Open data, so it can be cached. */
export function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "", near = get<{ lat: number; lng: number }>("SELECT lat,lng FROM corners WHERE demo=0 ORDER BY status='live' DESC,id LIMIT 1");
  return NextResponse.json({ places: q.length > 80 ? [] : suggest(q, 8, near) }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
