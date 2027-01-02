import { UserError } from "@/lib/orders";
import { MAX_FILE } from "@/lib/print";
import { savePrintFile } from "@/lib/prints";
import { ensureShopper, myCorner } from "@/lib/session";
const no = (error: string, status = 400) => Response.json({ error }, { status });
/** Takes a file to be printed. Server actions stop at 9 MB, and a PDF is often bigger. */
export async function POST(req: Request) {
  const c = await myCorner(), size = Number(req.headers.get("content-length"));
  if (!c) return no("Choose your Corner first.");
  // The size is checked before the body is read, so a giant upload is refused early.
  if (!size) return no("Choose a file first.", 411);
  if (size > MAX_FILE + 1024 * 1024) return no("This is too big. Keep it under 20 MB.", 413);
  try {
    const files = (await req.formData()).getAll("file").filter((f): f is File => f instanceof File);
    return Response.json(await savePrintFile(await ensureShopper(), c.id, files), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof UserError) return no(e.message);
    console.error("Print upload failed", e); return no("The file didn't arrive. Please try again.", 500);
  }
}
