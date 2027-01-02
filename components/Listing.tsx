import { setListed } from "@/lib/actions";
import { shopStates } from "@/lib/shops";
import Act from "./Act";
/** Admin's approval for one shop, with what is still missing. */
export function Listing({ id }: { id: number }) {
  const s = shopStates(id)[0];
  return <section className="card req"><span className="grow"><b>{s.state}</b><small>{s.items} product{s.items === 1 ? "" : "s"} · {s.fee === "never" ? "First fee not paid" : "Fee paid"}</small></span>{s.listed ? <Act kind="ghost sm" confirm="Hide it from shoppers?" run={setListed.bind(null, id, false)}>Hide from shoppers</Act> : <Act kind="sm" confirm="Show it to shoppers?" run={setListed.bind(null, id, true)}>Approve and list</Act>}</section>;
}
