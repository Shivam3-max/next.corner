import Act from "@/components/Act";
import { MemberForm, NewPass, StarterTeam } from "@/components/TeamForms";
import { setMember } from "@/lib/actions";
import { all } from "@/lib/db";
import { clock } from "@/lib/money";
import { needStaff } from "@/lib/session";
import { cornersOf, isJob, JOBS, PERMS, permsOf, type TeamRow } from "@/lib/team";
export const metadata = { title: "Team" };
export default async function Page() {
  await needStaff("admin");
  const l = all<TeamRow>("SELECT * FROM staff WHERE role='admin' AND job IS NOT NULL ORDER BY off,name"), corners = all<{ id: number; name: string }>("SELECT id,name FROM corners WHERE demo=0 ORDER BY id");
  return <><div className="shead"><h1>Team</h1><MemberForm corners={corners} label="Add a team member" /></div><p className="mute lead">Each person has their own login and sees only what you allow. Changes work at once, and everything they do shows in History.</p><StarterTeam show={!l.length} />
    <div className="people">{l.map((s) => { const p = permsOf(s), at = cornersOf(s); return <article className={"card" + (s.off ? " off" : "")} key={s.id}><div className="shead"><h2>{s.name}</h2><span className={"pill " + (s.off ? "cancelled" : s.must_change ? "new" : "delivered")}>{s.off ? "Switched off" : s.must_change ? "Not signed in yet" : "Active"}</span></div><p><b>{isJob(s.job) ? JOBS[s.job].name : s.job}</b> · {s.username}{s.phone ? ` · ${s.phone}` : ""}</p><p className="mute">{p.map((k) => PERMS[k][0]).join(", ")}</p><p className="mute">{at ? corners.filter((c) => at.includes(c.id)).map((c) => c.name).join(", ") : "Every Corner"}{s.seen_at ? ` · Last sign-in ${clock(s.seen_at)}` : ""}</p>
      <div className="rowbtns"><MemberForm id={s.id} corners={corners} label="Change" now={{ name: s.name ?? "", phone: s.phone ?? "", job: isJob(s.job) ? s.job : "field", perms: p, corners: at, target: s.target ?? 0 }} />{!s.off && <NewPass id={s.id} />}<Act kind="ghost sm" confirm={s.off ? "Allow sign-in again?" : "Sign out and block?"} run={setMember.bind(null, s.id, !s.off)}>{s.off ? "Switch on" : "Switch off"}</Act></div></article>; })}</div>
    <section><h1 className="h1">What each job can do</h1><p className="mute lead">These are the starting ticks. You can change them for each person.</p><div className="tablewrap"><table className="matrix"><thead><tr><th>Permission</th>{Object.values(JOBS).map((j) => <th key={j.name}>{j.name}</th>)}</tr></thead><tbody>{Object.entries(PERMS).map(([k, v]) => <tr key={k}><td><b>{v[0]}</b><small>{v[1]}</small></td>{Object.values(JOBS).map((j) => <td key={j.name}>{(j.perms as readonly string[]).includes(k) ? "Yes" : "–"}</td>)}</tr>)}<tr><td><b>Team, settings, history and demo</b><small>Only you, always</small></td>{Object.values(JOBS).map((j) => <td key={j.name}>–</td>)}</tr></tbody></table></div></section></>;
}
