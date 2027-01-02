import Act from "@/components/Act";
import { ResetPass } from "@/components/Growth";
import { MyPasscode } from "@/components/MoneyForms";
import { setLogin } from "@/lib/actions";
import { all } from "@/lib/db";
import { demoView, needStaff } from "@/lib/session";
export default async function Page() {
  await needStaff("admin");
  const l = all<{ id: number; role: string; username: string; off: number; name: string; corner: string; live: number }>("SELECT f.id,f.role,f.username,f.off,COALESCE(s.name,r.name) name,c.name corner,(SELECT count(*) FROM sessions WHERE staff_id=f.id AND expires>?) live FROM staff f LEFT JOIN stores s ON f.role='store' AND s.id=f.ref_id LEFT JOIN runners r ON f.role='runner' AND r.id=f.ref_id LEFT JOIN corners c ON c.id=COALESCE(s.corner_id,r.corner_id) WHERE f.role<>'admin' AND c.demo=? ORDER BY f.role,name", Date.now(), await demoView());
  const Table = ({ role, t, none }: { role: string; t: string; none: string }) => { const m = l.filter((x) => x.role === role); return <section><h1 className="h1">{t}</h1>{m.length ? <div className="tablewrap"><table><thead><tr><th>Name</th><th>Username</th><th>Login</th><th></th></tr></thead><tbody>{m.map((x) => <tr key={x.id}><td><b>{x.name}</b><small>{x.corner}</small></td><td>{x.username}</td><td><span className={"pill " + (x.off ? "cancelled" : x.live ? "delivered" : "")}>{x.off ? "Switched off" : x.live ? "Signed in" : "Signed out"}</span></td><td><div className="rowbtns">{!x.off && <ResetPass id={x.id} name={x.name} />}<Act kind="ghost sm" confirm={x.off ? "Allow sign-in again?" : role === "store" ? "Close this shop and sign it out?" : "Sign out and block?"} run={setLogin.bind(null, x.id, !x.off)}>{x.off ? "Switch on" : "Switch off"}</Act></div></td></tr>)}</tbody></table></div> : <p className="lane0">{none}</p>}</section>; };
  return <><Table role="runner" t="Runners" none="Add a Runner under Shops and Corners." /><Table role="store" t="Shops" none="A login is made when you give a shop its Spot." /><section><h1 className="h1">My passcode</h1><MyPasscode /></section></>;
}
