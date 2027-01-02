"use client";
import { useActionState, useState } from "react";
import { login } from "@/lib/actions";
export default function LoginForm({ role: first }: { role: string }) {
  const [role, setRole] = useState(first), [s, act, busy] = useActionState(login, { error: "" });
  return <form action={act} className="card"><h1>Sign in</h1><div className="seg" role="group" aria-label="I am a">{[["store", "Store"], ["runner", "Runner"], ["admin", "Admin"]].map(([k, n]) => <button type="button" key={k} data-role={k} aria-pressed={role === k} className={role === k ? "on" : ""} onClick={() => setRole(k)}>{n}</button>)}</div>
    <input type="hidden" name="role" value={role} /><label>{role === "store" ? "Mobile number or username" : "Username"}<input name="username" required autoComplete="username" autoCapitalize="none" /></label><label>Passcode<input name="passcode" type="password" required autoComplete="current-password" /></label>{s.error && <p className="err" role="alert">{s.error}</p>}<button className="btn wide" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button></form>;
}
