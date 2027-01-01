// What the home page shows. Everything here is checked against the shops' live stock before it appears.
import type { Product } from "./types";
type Pick = { cats: string[]; subs?: string[]; not?: string[] };
export type Tab = Pick & { key: string; label: string; icon: string; color: string; title: string; text: string; pics: string[] };
const SNACKS = ["Chips & Snacks", "Biscuits", "Chocolates", "Cold Drinks & Juices", "Tea & Coffee", "Noodles & Pasta", "Instant & Frozen", "Cakes", "Cookies & Rusk", "Sweets"];
const T = (key: string, label: string, icon: string, color: string, title: string, text: string, pick: Pick, pics: string): Tab => ({ key, label, icon, color, title, text, ...pick, pics: pics.split(" ") });
export const TABS: Tab[] = [
  T("all", "All", "bag", "#2434d6", "Fresh for tonight", "Vegetables, fruit and everything else from the shops around your corner.", { cats: [] }, "cauliflower red-onions tomatoes green-capsicum carrots bananas"),
  T("fresh", "Fresh", "leaf", "#0c6b38", "Straight from the cart", "Fruit, vegetables and eggs.", { cats: ["produce", "meat"] }, "broccoli oranges tomatoes green-capsicum pineapple red-onions"),
  T("dairy", "Dairy", "milk", "#1757b8", "Milk before the kettle boils", "Milk, curd, paneer, butter and bread.", { cats: ["dairy"] }, "britannia-brown-bread amul-gold-full-cream-milk amul-butter verka-curd amul-cheese-slices"),
  T("snacks", "Snacks", "cookie", "#a83208", "Something to munch", "Chips, biscuits, sweets, tea and cold drinks.", { cats: ["grocery", "bakery"], subs: SNACKS }, "amul-kool-kesar haldirams-aloo-bhujia haldirams-gulab-jamun britannia-bourbon tata-tea-premium-leaf"),
  T("grocery", "Grocery", "sack", "#8a4b08", "The monthly list, today", "Flour, rice, lentils, oil and spices.", { cats: ["grocery"], not: SNACKS }, "amul-organic-toor-dal organic-tattva-chakki-atta amul-pure-ghee-pouch tata-salt-rock-salt-jar tata-sampann-garam-masala"),
  T("pharmacy", "Pharmacy", "pill", "#0a6660", "Feel better, sooner", "Pain relief, vitamins, sexual wellness and supports. Nothing that needs a prescription.", { cats: ["health"] }, "patanjali-chyawanprash zandu-balm-ultra-power dr-trust-digital-thermometer durex-air-ultra-thin himalaya-koflet-h-lozenges"),
  T("beauty", "Beauty", "sparkle", "#9a2168", "Ready before they ring", "Face, hair, bath and oral care.", { cats: ["beauty"] }, "mamaearth-onion-hair-oil dot-and-key-strawberry-face-wash plum-vanilla-caramello-body-wash biotique-neem-face-wash perfora-whitening-toothpaste"),
  T("gadgets", "Gadgets", "headphones", "#23274f", "Charged and ready", "Earbuds, chargers, power banks and accessories.", { cats: ["gadgets"] }, "boat-energyshroom-power-bank boat-rockerz-430-gen-2 boat-airdopes-181-pro boat-25w-usb-c-charger zebronics-wireless-mouse"),
  T("home", "Home", "lamp", "#115e74", "Fix it, clean it, light it", "Kitchen, cleaning, lights, hardware and festive.", { cats: ["home", "electrical", "hardware", "flowers"] }, "milton-thermosteel-bottle borosil-pro-chef-kadhai-with-lid bajaj-softlite-table-lamp patanjali-liquid-detergent iris-pillar-candles"),
  T("kids", "Kids & Pets", "baby", "#5536b0", "For small humans and big paws", "Baby care, toys, school and pet food.", { cats: ["petbaby", "stationery"] }, "himalaya-gentle-baby-lotion skillmatics-snip-snip-craft luvlap-diaper-pants-medium godrej-ninja-adult-dog-food scholar-prism-notebook-blue"),
];
export const inTab = (t: Pick, p: { cat: string; sub: string }) => (!t.cats.length || t.cats.includes(p.cat)) && (!t.subs || t.subs.includes(p.sub)) && !(t.not?.includes(p.sub));

export type Banner = { tab: string; title: string; text: string; cta: string; href: string; bg: string; ink?: boolean; pics: string[] };
const q = (s: string) => "/search?q=" + encodeURIComponent(s), sub = (c: string, s: string) => `/category/${c}?sub=${encodeURIComponent(s)}`;
const B = (tab: string, title: string, text: string, cta: string, href: string, bg: string, pics: string, ink = false): Banner => ({ tab, title, text, cta, href, bg, ink, pics: pics.split(" ") });
export const BANNERS: Banner[] = [
  B("dairy", "The whole Amul shelf", "Milk, butter, cheese, ice cream", "Shop Amul", q("amul"), "#ffcf3f", "amul-vanilla-magic-ice-cream amul-gold-full-cream-milk amul-butter amul-kool-kesar amul-cheese-slices", true),
  B("fresh", "Fruit bowl, refilled", "Sweet, ripe and ready to eat", "Shop fruit", sub("produce", "Fruits"), "#ffb648", "oranges pineapple bananas red-apples mangoes", true),
  B("snacks", "Tea-time, sorted", "Haldiram's for the whole table", "Shop Haldiram's", q("haldirams"), "#c41f2c", "haldirams-kaju-kashmiri-mix haldirams-aloo-bhujia haldirams-khatta-meetha haldirams-bhujia-sev"),
  B("gadgets", "Plug in. Tune out.", "boAt earbuds, headphones, chargers", "Shop boAt", q("boat"), "#15171f", "boat-rockerz-plus-440 boat-rockerz-430-gen-2 boat-airdopes-181-pro boat-airdopes-423-anc"),
  B("pharmacy", "Be ready tonight", "Durex and Skore, minutes away", "Shop wellness", sub("health", "Sexual Wellness"), "#4b1d8f", "durex-extra-dots durex-air-ultra-thin durex-real-feel durex-intense"),
  B("dairy", "Mornings by Verka", "Curd, lassi, paneer and ghee", "Shop Verka", q("verka"), "#0b6e4f", "verka-ghee verka-curd verka-sweet-lassi verka-paneer"),
  B("dairy", "Ice cream o'clock", "Tubs, cones and family packs", "Shop ice cream", sub("dairy", "Ice Cream"), "#ff9fc0", "amul-rajbhog-ice-cream amul-vanilla-magic-ice-cream amul-chocolate-brownie-ice-cream amul-king-alphonso-ice-cream", true),
  B("beauty", "Good skin, no queue", "Dot & Key, Plum, Minimalist and more", "Shop face care", sub("beauty", "Face Care"), "#f7b5cd", "dot-and-key-watermelon-clay-mask dot-and-key-strawberry-face-wash plum-rice-water-face-wash biotique-neem-face-wash derma-co-salicylic-face-wash", true),
  B("home", "Lights back on", "Bulbs, battens, torches and extensions", "Shop electricals", "/category/electrical", "#14213d", "bajaj-beam-max-led-batten-25-w bajaj-softlite-table-lamp bajaj-ivora-led-lamp-9-w bajaj-raftaar-jumbo-torch"),
  B("pharmacy", "Look after yourself", "Honey, vitamins and daily wellness", "Shop vitamins", sub("health", "Vitamins & Wellness"), "#0c8f83", "patanjali-apple-cider-vinegar patanjali-chyawanprash baidyanath-chyawan-vit-sugar-free himalaya-ashwagandha-gummies"),
  B("snacks", "Biscuit tin, full again", "Britannia and Parle favourites", "Shop biscuits", sub("grocery", "Biscuits"), "#6b2fb3", "britannia-jim-jam britannia-good-day-choco-chip britannia-bourbon britannia-good-day-butter"),
  B("grocery", "Dry fruits by the handful", "Happilo, Farmley and Patanjali", "Shop dry fruits", sub("grocery", "Dry Fruits"), "#24563a", "happilo-walnut-kernels happilo-californian-almonds happilo-whole-cashews happilo-nutty-trail-mix"),
  B("grocery", "Wok on", "Noodles, soups and sauces", "Shop noodles", sub("grocery", "Noodles & Pasta"), "#e4572e", "chings-veg-hakka-noodles chings-hot-garlic-noodles chings-manchow-soup chings-korean-ramen"),
  B("home", "Kitchen, upgraded", "Borosil, Milton and Signoraware", "Shop kitchen", "/category/home", "#a9dfe6", "milton-thermosteel-bottle borosil-pro-chef-kadhai-with-lid larah-elega-dinner-set signoraware-steel-bottle", true),
  B("kids", "Boredom, cancelled", "Games, puzzles and crafts", "Shop toys", sub("stationery", "Toys & Games"), "#1c9be8", "skillmatics-dibs-trivia-game skillmatics-snip-snip-craft skillmatics-rainbow-puzzle skillmatics-chess-kickoff"),
  B("kids", "Dinner for the good dog", "Food and treats for dogs and cats", "Shop pet food", sub("petbaby", "Dog Food"), "#f4a13b", "himalaya-puppy-food-chicken-and-rice godrej-ninja-adult-dog-food drools-chicken-chunks-in-gravy sheba-melty-spoons-cat-treat", true),
  B("home", "Set the evening glowing", "Candles, incense and lamps", "Shop festive", "/category/flowers", "#7a2e12", "iris-pillar-candles phool-vrinda-incense-sticks cycle-ghee-diyas iris-shot-glass-candles"),
];

/** Category blocks on the home page: heading, then [label, category, sub-category]. */
export const GROUPS: [string, [string, string, string][]][] = [
  ["Grocery & Kitchen", [["Vegetables", "produce", "Vegetables"], ["Fruits", "produce", "Fruits"], ["Milk", "dairy", "Milk"], ["Curd & Lassi", "dairy", "Curd & Chilled Drinks"], ["Butter & Ghee", "dairy", "Butter & Ghee"], ["Cheese", "dairy", "Cheese"], ["Paneer & Cream", "dairy", "Paneer & Cream"], ["Bread & Buns", "dairy", "Bread & Buns"], ["Eggs", "meat", "Eggs"], ["Flours", "grocery", "Flours"], ["Rice & Grains", "grocery", "Rice & Grains"], ["Lentils", "grocery", "Lentils & Pulses"], ["Oil & Ghee", "grocery", "Oil & Ghee"], ["Spices", "grocery", "Spices"], ["Dry Fruits", "grocery", "Dry Fruits"], ["Breakfast", "grocery", "Breakfast"]]],
  ["Snacks & Drinks", [["Chips & Snacks", "grocery", "Chips & Snacks"], ["Biscuits", "grocery", "Biscuits"], ["Chocolates", "grocery", "Chocolates"], ["Cold Drinks", "grocery", "Cold Drinks & Juices"], ["Ice Cream", "dairy", "Ice Cream"], ["Tea & Coffee", "grocery", "Tea & Coffee"], ["Noodles", "grocery", "Noodles & Pasta"], ["Sweets", "bakery", "Sweets"]]],
  ["Beauty & Wellness", [["Face Care", "beauty", "Face Care"], ["Hair Care", "beauty", "Hair Care"], ["Bath & Body", "beauty", "Bath & Body"], ["Oral Care", "beauty", "Oral Care"], ["Pain Relief", "health", "Pain Relief"], ["Vitamins", "health", "Vitamins & Wellness"], ["Sexual Wellness", "health", "Sexual Wellness"], ["Supports & Devices", "health", "Supports & Devices"]]],
  ["Home, Kids & More", [["Laundry", "home", "Laundry"], ["Cookware", "home", "Cookware"], ["Bottles & Storage", "home", "Storage & Bottles"], ["Bulbs & Lights", "electrical", "Bulbs & Lights"], ["Audio", "gadgets", "Audio"], ["Charging", "gadgets", "Charging"], ["Baby Care", "petbaby", "Baby Care"], ["Toys & Games", "stationery", "Toys & Games"], ["Cleaning", "home", "Dishwash & Cleaning"], ["Pens & Pencils", "stationery", "Pens & Pencils"]]],
];
export const BRANDS: [string, string, string, string][] = [
  ["Amul", "#e21f26", "amul-butter", "amul-gold-full-cream-milk"], ["Verka", "#0b7a4b", "verka-curd", "verka-sweet-lassi"], ["boAt", "#20222c", "boat-rockerz-430-gen-2", "boat-airdopes-181-pro"], ["Haldiram's", "#b3131f", "haldirams-aloo-bhujia", "haldirams-rasgulla"],
  ["Britannia", "#7b2cbf", "britannia-good-day-cashew", "britannia-bourbon"], ["Himalaya", "#0d7d6c", "himalaya-gentle-baby-lotion", "himalaya-aloe-vera-face-wash"], ["Durex", "#0a4ea3", "durex-extra-dots", "durex-air-ultra-thin"], ["Patanjali", "#c75a0a", "patanjali-chyawanprash", "patanjali-tomato-ketchup"],
  ["Tata", "#243c8f", "tata-tea-premium-leaf", "tata-salt-rock-salt-jar"], ["Mamaearth", "#1c8a9e", "mamaearth-onion-hair-oil", "mamaearth-ubtan-body-lotion"], ["Bajaj", "#0f4c9c", "bajaj-softlite-table-lamp", "bajaj-ivora-led-lamp-9-w"], ["Milton", "#a3193f", "milton-thermosteel-bottle", "milton-flora-tiffin"],
  ["Maggi", "#c99700", "maggi-2-minute-masala-noodles", "maggi-rich-tomato-ketchup"], ["Nescafé", "#8c1420", "nescafe-classic-coffee", "nescafe-gold-blend-coffee"], ["Coca-Cola", "#c8102e", "coca-cola", "coca-cola-zero-sugar-can"], ["Colgate", "#b5121b", "colgate-strong-teeth-toothpaste", "colgate-plax-fresh-mint-mouthwash"],
  ["Dettol", "#1d7a3a", "dettol-antiseptic-liquid", "dettol-original-soap"], ["Harpic", "#1d3f9c", "harpic-power-plus-original", "harpic-bathroom-cleaner-lemon"], ["Bonn", "#a8232f", "bonn-white-bread", "bonn-suji-rusk"], ["DOMS", "#1f4fa3", "doms-neon-pencils", "doms-brush-pens"],
];
const off = (p: Product) => Math.round((1 - p.price / p.mrp) * 100);
export type Block = { title: string; href: string; cat: string; sub: string; best: number; from: number; items: Product[] };
/** One block per sub-category, taking turns between categories so the page keeps changing. */
export function blocks(items: Product[]): Block[] {
  const by = new Map<string, Product[]>();
  for (const p of items) { const k = p.cat + "|" + p.sub; by.get(k)?.push(p) ?? by.set(k, [p]); }
  const lanes = new Map<string, Block[]>();
  for (const l of by.values()) {
    const { cat, sub: s } = l[0], b = { title: s, href: sub(cat, s), cat, sub: s, best: Math.max(...l.map(off)), from: Math.min(...l.map((p) => p.price)), items: l };
    lanes.get(cat)?.push(b) ?? lanes.set(cat, [b]);
  }
  const out: Block[] = [], ls = [...lanes.values()];
  for (let i = 0; ls.some((l) => l[i]); i++) for (const l of ls) if (l[i]) out.push(l[i]);
  return out;
}
