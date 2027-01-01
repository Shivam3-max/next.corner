import Link from "next/link";
/** Shown on every public page. Payment companies and shoppers both look for these. */
export default function Policies() {
  return <>{[["terms", "Terms"], ["privacy", "Privacy"], ["refunds", "Refunds"], ["contact", "Contact"]].map(([k, n]) => <Link key={k} href={"/help/" + k}>{n}</Link>)}</>;
}
