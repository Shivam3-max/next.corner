import Link from "next/link";
import LoginForm from "@/components/LoginForm";
import Logo from "@/components/Logo";
export const metadata = { title: "Staff sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const f = (await searchParams).for;
  return <main className="login"><Link href="/" className="homelink"><Logo /></Link><LoginForm role={f === "runner" || f === "admin" ? f : "store"} /><p className="mute">Own a shop? <Link href="/partner">Bring it online</Link></p></main>;
}
