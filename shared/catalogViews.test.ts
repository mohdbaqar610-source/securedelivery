import { describe, expect, it } from "vitest";
import { productsForView } from "./catalogViews";
import { PRODUCT_CATALOG, defaultPack, medicineSlug, priceForPack } from "./products";

describe("catalog view selection", () => {
  it("keeps Home focused with nine medicine examples rather than the full catalog", () => {
    const products = productsForView("home");
    expect(products).toHaveLength(9);
    expect(products.map((product) => product.name)).toEqual(["Tramadol", "Tapentadol", "Ambien", "Xanax", "Citra", "Valium", "Clonazepam", "Floricet", "Hydrocodone"]);
  });

  it("returns nine distinct curated medicines for Shop", () => {
    const products = productsForView("shop");
    expect(products).toHaveLength(9);
    expect(products.map((product) => product.name)).toEqual([
      "Tramadol",
      "Tapentadol",
      "Ambien",
      "Xanax",
      "Citra",
      "Valium",
      "Butalbital",
      "Soma",
      "Oxycodone",
    ]);
  });

  it("returns one visible card per medicine without Aspocdet for All Products", () => {
    const products = productsForView("all-products");
    expect(products).toHaveLength(24);
    expect(new Set(products.map((product) => product.name.toLowerCase())).size).toBe(products.length);
    expect(products.some((product) => product.name === "Aspocdet")).toBe(false);
  });

  it("keeps every raw strength record available to medicine detail pages", () => {
    expect(PRODUCT_CATALOG.every((product) => {
      const route = `/medicine/${medicineSlug(product.name)}`;
      const firstVariant = product.variants?.[0];
      return route.startsWith("/medicine/") && Boolean(firstVariant) && defaultPack(product) === firstVariant?.pills && priceForPack(product, firstVariant?.pills) === firstVariant?.price;
    })).toBe(true);
  });
});
