import master from "./master.json" with { type: "json" };
/** The ready-made catalogue. Shops tick what they sell; photos live in public/pics/<pic>.webp. */
export type Master = { id: string; name: string; brand: string; unit: string; mrp: number; price: number; cat: string; sub: string; pic: string; words: string; store: string };
export const MASTER = master as Master[];

export type Category = { key: string; name: string; short: string; pics: [string, string]; color: string };
export const CATEGORIES: Category[] = [
  { key: "produce", name: "Fruits & Vegetables", short: "Fresh", pics: ["green-capsicum", "tomatoes"], color: "#2f9e44" },
  { key: "dairy", name: "Dairy & Bread", short: "Dairy", pics: ["amul-gold-full-cream-milk", "amul-butter"], color: "#3b82f6" },
  { key: "grocery", name: "Grocery & Staples", short: "Grocery", pics: ["organic-tattva-chakki-atta", "haldirams-aloo-bhujia"], color: "#d9822b" },
  { key: "bakery", name: "Bakery & Sweets", short: "Bakery", pics: ["haldirams-gulab-jamun", "britannia-swiss-roll-choco"], color: "#d6457a" },
  { key: "meat", name: "Eggs & Meat", short: "Eggs", pics: ["eggoz-nutrition-brown-eggs", "eggoz-nutrition-white-eggs"], color: "#c98a4b" },
  { key: "health", name: "Pharmacy & Wellness", short: "Pharmacy", pics: ["patanjali-chyawanprash", "dr-trust-digital-thermometer"], color: "#0c9488" },
  { key: "beauty", name: "Beauty & Personal Care", short: "Beauty", pics: ["mamaearth-onion-hair-oil", "dot-and-key-strawberry-face-wash"], color: "#c2459f" },
  { key: "petbaby", name: "Baby & Pet Care", short: "Baby & Pet", pics: ["himalaya-gentle-baby-lotion", "godrej-ninja-adult-dog-food"], color: "#7c5cd6" },
  { key: "home", name: "Home & Kitchen", short: "Home", pics: ["milton-thermosteel-bottle", "borosil-pro-chef-kadhai-with-lid"], color: "#0c8599" },
  { key: "gadgets", name: "Mobiles & Gadgets", short: "Gadgets", pics: ["boat-rockerz-430-gen-2", "boat-airdopes-181-pro"], color: "#364fc7" },
  { key: "electrical", name: "Electricals", short: "Electrical", pics: ["bajaj-softlite-table-lamp", "bajaj-ivora-led-lamp-9-w"], color: "#f0a500" },
  { key: "hardware", name: "Hardware & Plumbing", short: "Hardware", pics: ["plantex-kitchen-sink-tap", "plantex-15-in-1-multitool"], color: "#5c677d" },
  { key: "stationery", name: "Stationery & Gifts", short: "Stationery", pics: ["scholar-prism-notebook-pink", "skillmatics-rainbow-puzzle"], color: "#1c7ed6" },
  { key: "flowers", name: "Flowers & Festive", short: "Festive", pics: ["iris-pillar-candles", "phool-vrinda-incense-sticks"], color: "#e8590c" },
];

/** Demo shops of the Sector 23 Corner. Each lists the catalogue items marked with its slug. */
export type SeedStore = { slug: string; name: string; cat: string; tagline: string; color: string };
const S = (slug: string, name: string, cat: string, tagline: string, color: string): SeedStore => ({ slug, name, cat, tagline, color });
export const STORES: SeedStore[] = [
  S("fresh-basket", "Fresh Basket Grocers", "grocery", "Everyday staples at shop price", "#d9822b"),
  S("corner-pantry", "The Corner Pantry", "grocery", "Snacks, tea and quick meals", "#b4532a"),
  S("green-cart", "Green Cart Produce", "produce", "Fruit and vegetables, every morning", "#2f9e44"),
  S("morning-dairy", "Morning Dairy", "dairy", "Milk, curd and bread by 8 am", "#3b82f6"),
  S("carepoint", "CarePoint Pharmacy", "health", "Everyday wellness, no prescription items", "#0c9488"),
  S("golden-crust", "Golden Crust Bakery", "bakery", "Cakes, cookies and sweets", "#d6457a"),
  S("paper-and-pen", "Paper & Pen", "stationery", "School, office and last-minute gifts", "#1c7ed6"),
  S("brightspark", "BrightSpark Electricals", "electrical", "Lights back on in minutes", "#f0a500"),
  S("fixwell", "FixWell Hardware", "hardware", "The right part for the small job", "#5c677d"),
  S("pocket-tech", "Pocket Tech", "gadgets", "Chargers, audio and accessories", "#364fc7"),
  S("glow-room", "The Glow Room", "beauty", "Skin, hair and daily care", "#c2459f"),
  S("tots-and-tails", "Tots & Tails", "petbaby", "For little ones and furry ones", "#7c5cd6"),
  S("homeware-house", "Homeware House", "home", "Cleaning and kitchen essentials", "#0c8599"),
  S("bloom-and-light", "Bloom & Light", "flowers", "Incense, candles and plants", "#e8590c"),
  S("farmhouse-cuts", "Farmhouse Eggs", "meat", "Farm eggs, chilled and boxed", "#c98a4b"),
];
