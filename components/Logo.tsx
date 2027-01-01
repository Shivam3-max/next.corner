// Corner O: a round letter with one sharp corner, so it is also a map pin. Every other letter shares its curves.
const N = "M0 0V-124H56A56 56 0 0 1 112-68V0H78V-68A22 22 0 0 0 34-68V0Z";
const E = "M115.7-30A62 64 0 1 1 122.9-50H36.04A28 32 0 0 0 62-30ZM36.04-74A28 32 0 0 1 87.96-74Z";
const R = "M0 0V-124H80V-90H60A26 26 0 0 0 34-64V0Z";
const O = "M0 0V-63A62 63 0 1 1 62 0ZM62-95A28 32 0 1 0 62-31A28 32 0 1 0 62-95Z";
const X = "M0-124H43.5L59-98.2L74.5-124H118L80.75-62L118 0H74.5L59-25.8L43.5 0H0L37.25-62Z";
const T = "M0-162H34V-124H66V-93H34V-50A18 18 0 0 0 52-32H70V0H50A50 50 0 0 1 0-50V-93H-22V-124H0Z";
const C = "M104-109.1A62 64 0 1 0 104-14.9V-37H79.5A28 32 0 1 1 79.5-87H104Z";
const NEXT: [string, number][] = [[N, 0], [E, 124], [X, 255], [T, 403]];
const CORNER: [string, number][] = [[C, 0], [O, 116], [R, 253], [N, 345], [E, 469], [R, 605]];
const word = (w: [string, number][], x: number, y: number) => w.map(([d, at]) => <path key={at} d={d} transform={`translate(${x + at} ${y})`} fill={d === O ? "#ff6a3d" : "currentColor"} fillRule="evenodd" />);

export const Mark = ({ size = 34 }: { size?: number }) => (
  <svg className="mark" width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
    <rect width="200" height="200" rx="50" fill="#2b3ff2" />
    <path d={O} transform="translate(38 163)" fill="#ff6a3d" fillRule="evenodd" />
  </svg>
);
/** The one-line name for headers. Letters follow the text colour. */
export default function Logo() {
  return <span className="logo"><svg className="name" viewBox="0 -163 1172 166" role="img" aria-label="NextCorner">{word(NEXT, 0, 0)}{word(CORNER, 487, 0)}</svg><Mark /></span>;
}
