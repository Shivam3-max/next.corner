import { services } from "@/lib/services";
import { needStaff } from "@/lib/session";
export default async function Page() {
  await needStaff("admin");
  return <><h1 className="h1">Outside services</h1><p className="mute lead">Each one switches on when its key is added to the server settings. Until then the platform uses the fallback shown here.</p><div className="storegrid svc">{services().map((s) => <article className="card" key={s.key}><div className="shead"><h2>{s.name}</h2><span className={"pill " + (s.ready ? "delivered" : "new")}>{s.ready ? "Key added" : "Demo mode"}</span></div><p>{s.does}</p>{!s.ready && <p className="mute">{s.demo}.</p>}</article>)}</div></>;
}
