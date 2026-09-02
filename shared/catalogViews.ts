import { HOME_FEATURED_PRODUCT_IDS, PRODUCT_CATALOG, SHOP_FEATURED_PRODUCT_IDS, type Product } from "./products";

export type CatalogView = "home" | "shop" | "all-products";

const HOME_FEATURED_IDS = new Set<string>(HOME_FEATURED_PRODUCT_IDS);
const SHOP_FEATURED_IDS = new Set<string>(SHOP_FEATURED_PRODUCT_IDS);

/**
 * Keeps one representative card per medicine name for visible catalog views.
 * The underlying PRODUCT_CATALOG is intentionally unchanged so the medicine
 * detail page can continue to expose every strength and pack variant.
 */
function uniqueMedicineCards(products: Product[]): Product[] {
  const seenNames = new Set<string>();
  return products.filter((product) => {
    const normalizedName = product.name.trim().toLocaleLowerCase();
    if (seenNames.has(normalizedName)) return false;
    seenNames.add(normalizedName);
    return true;
  });
}

/**
 * Home presents a small example set without the full catalog grid. Shop presents
 * six curated examples, while All Products exposes one visible card per medicine.
 */
export function productsForView(view: CatalogView, catalog: Product[] = PRODUCT_CATALOG): Product[] {
  const source = view === "home"
    ? catalog.filter((product) => HOME_FEATURED_IDS.has(product.id))
    : view === "shop"
      ? catalog.filter((product) => SHOP_FEATURED_IDS.has(product.id))
      : catalog;

  return uniqueMedicineCards(source);
}
