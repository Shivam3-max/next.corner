"use client";
import { useState } from "react";
import { askStore } from "@/lib/actions";
import Icon from "./Icons";
export default function Ask({ storeId, name, mine }: { storeId: number; name: string; mine: { id: number; body: string; reply: string | null }[] }) {
  const [open, setOpen] = useState(false), [body, setBody] = useState(""), [msg, setMsg] = useState("");
  return <div className="ask"><button className="btn ghost" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n="chat" s={18} />Ask the store</button>
    {open && <div className="askbox"><form onSubmit={async (e) => { e.preventDefault(); const r = await askStore(storeId, body); if (r.ok) { setBody(""); setMsg("Sent. The reply will show here."); } else setMsg(r.error); }}><textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} maxLength={300} placeholder={`Ask ${name} anything, like "Do you have a smaller pack?"`} aria-label="Your question" /><button className="btn sm">Send</button></form>{msg && <p role="status">{msg}</p>}
      {mine.map((q) => <div className="qa" key={q.id}><p>{q.body}</p>{q.reply ? <p className="reply"><b>{name}:</b> {q.reply}</p> : <small>Waiting for a reply</small>}</div>)}</div>}</div>;
}
