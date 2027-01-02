import { approveShop } from "@/lib/actions";
import { shopStates } from "@/lib/shops";
import Act from "./Act";
import { SendBack } from "./Setup";
type Shop = ReturnType<typeof shopStates>[number];
/** Approve and Send back for a waiting shop, or Hide for one that shows. */
export const Decide = ({ s }: { s: Shop }) => s.listed ? <SendBack id={s.id} label="Hide from shoppers" /> : s.waiting ? <><SendBack id={s.id} label="Send back" /><Act kind="sm" confirm="Show it to shoppers?" run={approveShop.bind(null, s.id)}>Approve and list</Act></> : null;
/** Where one shop stands, with what is still missing. */
export function Listing({ id }: { id: number }) {
  const s = shopStates(id)[0];
  return <section className="card req"><span className="grow"><b>{s.state}</b><small>{s.owner ? `${s.owner}, ` : ""}{s.phone}{s.address ? `, ${s.address}` : ""}</small><small>{s.left.length ? `Still to do: ${s.left.map((x) => x.title.toLowerCase()).join(", ")}` : `${s.items} product${s.items === 1 ? "" : "s"} · fee paid`}</small></span><Decide s={s} /></section>;
}
