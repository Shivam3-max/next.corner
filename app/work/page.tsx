import { redirect } from "next/navigation";
import { staff } from "@/lib/session";
/** Where the partner app opens: straight to the right desk, or to sign in. */
export default async function Page() {
  for (const r of ["store", "runner"] as const) if (await staff(r)) redirect("/" + r);
  redirect("/login?for=store");
}
