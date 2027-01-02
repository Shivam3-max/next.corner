import Icon from "./Icons";
/** The shop's own photo first, then the catalogue photo, then a plain box until someone adds one. */
export default function Pic({ p, eager }: { p: { photo?: string | null; art: string }; eager?: boolean }) {
  if (p.photo) return <img className="photo" src={`/photo/${p.photo}`} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />;
  if (p.art === "print") return <span className="nopic printpic"><Icon n="print" s={30} /></span>;
  if (!p.art || p.art === "box") return <span className="nopic"><Icon n="box" s={34} /></span>;
  return <Shot pic={p.art} eager={eager} />;
}
export const Shot = ({ pic, eager }: { pic: string; eager?: boolean }) => <img className="shot" src={`/pics/${pic}.webp`} alt="" loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />;
/** Two products, one tucked behind the other: used for every category tile. */
export const Duo = ({ pics }: { pics: string[] }) => <span className={"duo n" + Math.min(pics.length, 2)}>{pics.slice(0, 2).map((x) => <Shot key={x} pic={x} />)}</span>;
/** A row of products standing on one line, biggest in the middle: used for banners. */
export const Scene = ({ pics, eager }: { pics: string[]; eager?: boolean }) => <span className={"scene s" + pics.length} aria-hidden="true">{pics.map((x) => <i key={x}><Shot pic={x} eager={eager} /></i>)}</span>;
