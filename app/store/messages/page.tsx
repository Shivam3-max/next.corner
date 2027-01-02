import Act from "@/components/Act";
import PrintLine from "@/components/PrintLine";
import Reply from "@/components/Reply";
import { closeSwap } from "@/lib/actions";
import { all } from "@/lib/db";
import { ticketOf } from "@/lib/prints";
import { needStaff } from "@/lib/session";
/** A bad print is done again, so the file is still needed. */
function Again({ pid, oid }: { pid: number; oid: number }) { const t = ticketOf(pid, oid); return t && <PrintLine t={t} shop />; }
export default async function Page() {
  const s = await needStaff("store");
  const qs = all<{ id: number; body: string; reply: string | null }>("SELECT id,body,reply FROM questions WHERE store_id=? ORDER BY reply IS NOT NULL,id DESC LIMIT 50", s.ref_id);
  const sw = all<{ id: number; reason: string; status: string; name: string; unit: string; code: string; pid: number; oid: number }>("SELECT w.id,w.reason,w.status,i.name,i.unit,i.product_id pid,o.id oid,o.code FROM swaps w JOIN order_items i ON i.id=w.order_item_id JOIN order_stores x ON x.id=i.order_store_id JOIN orders o ON o.id=x.order_id WHERE w.store_id=? ORDER BY w.status DESC,w.id DESC LIMIT 50", s.ref_id);
  return <div className="split"><section><h1>Questions</h1>{qs.map((q) => <article className="card" key={q.id}><p>{q.body}</p>{q.reply ? <p className="reply">You: {q.reply}</p> : <Reply id={q.id} />}</article>)}{!qs.length && <p className="lane0">No questions yet.</p>}</section>
    <section><h1>Easy Swap</h1>{sw.map((w) => <article className="card" key={w.id}><b>{w.name}, {w.unit}</b><p>{w.code} · {w.reason}</p>{w.pid < 0 && w.status === "open" && <Again pid={w.pid} oid={w.oid} />}{w.status === "open" ? <Act kind="sm" run={closeSwap.bind(null, w.id)}>Swap done</Act> : <span className="pill delivered">Done</span>}</article>)}{!sw.length && <p className="lane0">No swaps to handle.</p>}</section></div>;
}
