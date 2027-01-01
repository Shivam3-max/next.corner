"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { replyQuestion } from "@/lib/actions";
export default function Reply({ id }: { id: number }) {
  const [t, setT] = useState(""), [err, setErr] = useState(""), r = useRouter();
  return <form className="swap" onSubmit={async (e) => { e.preventDefault(); const x = await replyQuestion(id, t); if (x.ok) r.refresh(); else setErr(x.error); }}><input value={t} onChange={(e) => setT(e.target.value)} placeholder="Type your reply" aria-label="Your reply" /><button className="btn sm">Reply</button>{err && <p className="err">{err}</p>}</form>;
}
