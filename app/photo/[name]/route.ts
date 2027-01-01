import { readPhoto } from "@/lib/photos";
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const b = await readPhoto((await params).name);
  if (!b) return new Response("Not found", { status: 404 });
  // A new upload always gets a new name, so the browser may keep this one for good.
  return new Response(new Uint8Array(b), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
}
