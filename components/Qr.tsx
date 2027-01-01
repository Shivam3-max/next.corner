import { qrSvg } from "@/lib/qr";
/** Always dark on white, in both themes, so every phone can scan it. */
export default async function Qr({ text, label }: { text: string; label: string }) {
  return <div className="qr" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: await qrSvg(text) }} />;
}
