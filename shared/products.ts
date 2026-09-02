export type MedicineSign = "circle" | "cross" | "tick";
export type PackVariant = { pills: number; price: number };
export type Product = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  emoji: string;
  imageUrl?: string;
  stockLabel: string;
  sign?: MedicineSign;
  variants?: PackVariant[];
};

/** Prices transcribed directly from the supplied pharmacy price list and displayed as USD. */
export const formatUsd = (amountUsd: number) => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
}).format(amountUsd);

export const HOME_FEATURED_PRODUCT_IDS = ["tramadol-100", "tapentadol-100", "ambien-10", "xanax-1", "citra-100", "valium-10", "clonazepam-2", "floricet", "hydrocodone-10"] as const;
export const SHOP_FEATURED_PRODUCT_IDS = ["tramadol-100", "tapentadol-100", "ambien-10", "xanax-1", "citra-100", "valium-10", "butalbital", "soma-350", "oxycodone-30"] as const;

export const PACK_PRICES: Record<MedicineSign, PackVariant[]> = {
  circle: [{ pills: 60, price: 275 }, { pills: 90, price: 325 }, { pills: 180, price: 429 }, { pills: 360, price: 725 }],
  cross: [{ pills: 60, price: 290 }, { pills: 90, price: 350 }, { pills: 180, price: 475 }, { pills: 360, price: 749 }],
  tick: [{ pills: 90, price: 299 }, { pills: 180, price: 475 }],
};

const medicine = (id: string, name: string, strength: string, sign: MedicineSign): Product => ({
  id,
  name,
  category: "Medicines",
  description: `${strength} · Select a pill pack before adding to cart`,
  price: PACK_PRICES[sign][0].price,
  emoji: "💊",
  imageUrl: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663922313704/TIMbGwxcwSrbaRZg.png",
  stockLabel: "In Stock",
  sign,
  variants: PACK_PRICES[sign],
});

export const PRODUCT_CATALOG: Product[] = [
  medicine("tramadol-100", "Tramadol", "100 mg", "circle"),
  medicine("tapentadol-100", "Tapentadol", "100 mg", "circle"),
  medicine("ambien-10", "Ambien", "10 mg", "circle"),
  medicine("xanax-1", "Xanax", "1 mg", "circle"),
  medicine("xanax-2", "Xanax", "2 mg", "circle"),
  medicine("citra-100", "Citra", "100 mg", "circle"),
  medicine("valium-10", "Valium", "10 mg", "circle"),
  medicine("clonazepam-2", "Clonazepam", "2 mg", "cross"),
  medicine("floricet", "Floricet", "Standard pack", "tick"),
  medicine("butalbital", "Butalbital", "Standard pack", "cross"),
  medicine("soma-350", "Soma", "350 mg", "tick"),
  medicine("hydrocodone-10", "Hydrocodone", "10 mg", "cross"),
  medicine("oxycodone-30", "Oxycodone", "30 mg", "cross"),
  medicine("adderall-30", "Adderall", "30 mg", "cross"),
  medicine("belbien-10", "Belbien", "10 mg", "cross"),
  medicine("ativan-2", "Ativan", "2 mg", "cross"),
  medicine("diazepam-2", "Diazepam", "2 mg", "cross"),
  medicine("norco-10", "Norco", "10 mg", "cross"),
  medicine("percocet-10-325", "Percocet", "10/325 mg", "cross"),
  medicine("roxicodone-30", "Roxicodone", "30 mg", "cross"),
  medicine("suboxone-2", "Suboxone", "2 mg", "cross"),
  medicine("viagra-200", "Viagra", "200 mg", "tick"),
  medicine("cialis-20-60-80", "Cialis", "20/60/80 mg", "tick"),
  medicine("ritalin-10", "Ritalin", "10 mg", "cross"),
  medicine("gabapentin-800-600", "Gabapentin", "800/600 mg", "tick"),
];

export const PRODUCT_BY_ID = Object.fromEntries(PRODUCT_CATALOG.map((product) => [product.id, product]));
export const medicineSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const priceForPack = (product: Product, pills?: number) => product.variants?.find((variant) => variant.pills === pills)?.price ?? product.price;
export const defaultPack = (product: Product) => product.variants?.[0]?.pills;
