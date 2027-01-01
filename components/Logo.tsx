// A street corner seen from above, with an awning: two roads meeting at a shop.
export const Mark = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="17" fill="#2b3ff2" />
    <path d="M16 49V28q0-12 12-12h21v11H31q-4 0-4 4v18z" fill="#fff" />
    <path d="M36 36h13v13H36z" fill="#ff6a3d" />
  </svg>
);
export default function Logo() {
  return <span className="logo"><Mark /><span>Next<b>Corner</b></span></span>;
}
