import { uploadShopPhoto } from "@/lib/actions";
import { rowsOfStore } from "@/lib/data";
import { MASTER } from "@/lib/catalog";
import { get } from "@/lib/db";
import ImportSheet from "./ImportSheet";
import PhotoButton from "./PhotoButton";
import { ProductList } from "./ProductRows";
/** Used by the shop itself and by admin when helping a shop join. */
export default function ShopProducts({ storeId, title, addHref }: { storeId: number; title: string; addHref: string }) {
  const items = rowsOfStore(storeId), photo = get<{ photo: string | null }>("SELECT photo FROM stores WHERE id=?", storeId)?.photo;
  return <><div className="shead"><h1>{title}</h1><span className="mute">{items.filter((i) => i.in_stock).length} of {items.length} in stock</span></div>
    <ProductList items={items} storeId={storeId} addHref={addHref} ready={MASTER.length} />
    <div className="tools"><ImportSheet storeId={storeId} /><section className="card"><h2>Shop front photo</h2>{photo ? <img className="shopshot" src={`/photo/${photo}`} alt="Your shop front" /> : <p className="mute">Shoppers see this on your store page.</p>}<PhotoButton wide label="Upload shop front photo" send={uploadShopPhoto.bind(null, storeId)}>{photo ? "Change photo" : "Add photo"}</PhotoButton></section></div></>;
}
