import { uploadShopPhoto } from "@/lib/actions";
import Link from "next/link";
import { rowsOfStore } from "@/lib/data";
import Icon from "./Icons";
import { MASTER } from "@/lib/catalog";
import { get } from "@/lib/db";
import ImportSheet from "./ImportSheet";
import PhotoButton from "./PhotoButton";
import { AddProduct, ProductRow } from "./ProductRows";
/** Used by the shop itself and by admin when helping a shop join. */
export default function ShopProducts({ storeId, title, addHref }: { storeId: number; title: string; addHref: string }) {
  const items = rowsOfStore(storeId), photo = get<{ photo: string | null }>("SELECT photo FROM stores WHERE id=?", storeId)?.photo;
  const shot = items.filter((i) => i.photo || i.art !== "box").length;
  return <><div className="shead"><h1>{title}</h1><span className="mute">{items.filter((i) => i.in_stock).length} of {items.length} in stock · {shot} with photos</span></div>
    <Link className="readybar" href={addHref}><span><b>Add from the ready-made catalogue</b><small>{MASTER.length} products with photos. Tick what you sell, set your price, done.</small></span><em>Choose products<Icon n="right" s={18} /></em></Link>
    <div className="tools"><ImportSheet storeId={storeId} /><section className="card"><h2>Shop front photo</h2>{photo ? <img className="shopshot" src={`/photo/${photo}`} alt="Your shop front" /> : <p className="mute">Shoppers see this on your store page.</p>}<PhotoButton wide label="Upload shop front photo" send={uploadShopPhoto.bind(null, storeId)}>{photo ? "Change photo" : "Add photo"}</PhotoButton></section></div>
    <AddProduct storeId={storeId} />{items.length > 0 ? <><p className="mute" style={{ marginTop: 14 }}>Tap a picture to add a photo of the product.</p><div className="plist">{items.map((p) => <ProductRow key={p.id} p={p} storeId={storeId} />)}</div></> : <p className="lane0">No products yet. Start with the ready-made catalogue above.</p>}</>;
}
