import ShopProducts from "@/components/ShopProducts";
import { needStaff } from "@/lib/session";
export default async function Page() { const s = await needStaff("store"); return <ShopProducts storeId={s.ref_id} title="Products" addHref="/store/products/add" />; }
