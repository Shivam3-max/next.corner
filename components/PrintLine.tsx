import type { Ticket } from "@/lib/prints";
import Icon from "./Icons";
/** What the shop needs to print one job: the file, which pages, and the shopper's note. */
export default function PrintLine({ t, shop }: { t: Ticket; shop?: boolean }) {
  return <div className="ticket">{t.pages && <span>Only pages <b>{t.pages.replace(/,/g, ", ")}</b> of {t.total}</span>}{t.note && <span>Note: <b>{t.note}</b></span>}
    {t.ready ? <a className={"btn sm" + (shop ? "" : " ghost")} href={`/print-file/${t.id}`} target="_blank" rel="noreferrer"><Icon n="print" s={17} />{shop ? "Open file to print" : "See your file"}</a> : <span className="mute">{shop ? "This file is deleted now." : "We deleted your file."}</span>}</div>;
}
