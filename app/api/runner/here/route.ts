import { NextResponse } from "next/server";
import { saveSpot, trackerOf } from "@/lib/track";
/** The Runner app posts here while it is in the background. The answer tells it when to stop. */
export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{48})$/)?.[1], runner = token ? trackerOf(token) : null;
  if (!runner) return NextResponse.json({ on: false }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { lat?: number; lng?: number } | null;
  return NextResponse.json({ on: saveSpot(runner, b?.lat, b?.lng) });
}
