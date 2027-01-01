import Link from "next/link";
import Logo from "@/components/Logo";
import credits from "@/lib/credits.json";
export const metadata = { title: "Credits" };
export default function Page() {
  return <main className="wrap page credits"><Link href="/"><Logo /></Link><h1 className="h1">Credits</h1><p>Packaged products are shown with the brands&apos; own pack photos. Brand names and packs belong to their owners, and NextCorner is not affiliated with them.</p>
    <p>Our fruit, vegetable and egg photos come from these photographers on Wikimedia Commons. We removed the backgrounds, resized and sometimes cropped them. The edited photos keep the same licence.</p>
    <div className="tablewrap"><table><thead><tr><th>Photo</th><th>Photographer</th><th>Licence</th></tr></thead><tbody>{credits.map((c) => <tr key={c.item}><td><a href={c.page}>{c.item}</a></td><td>{c.by}</td><td>{c.link ? <a href={c.link}>{c.licence}</a> : c.licence}</td></tr>)}</tbody></table></div>
    <h2>Pin codes and place names</h2><p>From <a href="https://www.geonames.org">GeoNames</a>, under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. We tidied the spelling and grouped places by pin code.</p></main>;
}
