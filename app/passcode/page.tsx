import Link from "next/link";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { MyPasscode } from "@/components/MoneyForms";
import { anyStaff } from "@/lib/session";
export const metadata = { title: "Your passcode" };
export default async function Page() {
  const me = await anyStaff(); if (!me) redirect("/login");
  const back = "/" + me.role;
  return <main className="login"><Logo /><div className="wide"><h1 className="h1">{me.must_change ? "Choose your own passcode" : "Change your passcode"}</h1><p className="mute lead">{me.must_change ? "The one you were given works once. Pick a new one that only you know, then you can start." : `You are signed in as ${me.username}.`}</p><MyPasscode least={me.role !== "admin" ? 8 : me.job ? 10 : 12} then={back} /></div>{!me.must_change && <p className="mute"><Link href={back}>Go back</Link></p>}</main>;
}
