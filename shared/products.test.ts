import { describe, expect, it } from "vitest";
import { PACK_PRICES, PRODUCT_BY_ID, PRODUCT_CATALOG, SHOP_FEATURED_PRODUCT_IDS, formatUsd, priceForPack } from "./products";

describe("shared USD catalog pricing", () => {
  it("keeps the supplied pack-list values as exact USD amounts", () => {
    expect(PACK_PRICES.circle).toEqual([{ pills: 60, price: 275 }, { pills: 90, price: 325 }, { pills: 180, price: 429 }, { pills: 360, price: 725 }]);
    expect(PACK_PRICES.cross).toEqual([{ pills: 60, price: 290 }, { pills: 90, price: 350 }, { pills: 180, price: 475 }, { pills: 360, price: 749 }]);
    expect(PACK_PRICES.tick).toEqual([{ pills: 90, price: 299 }, { pills: 180, price: 475 }]);
  });

  it("formats customer-facing amounts with a dollar sign while preserving listed values", () => {
    expect(formatUsd(275)).toBe("$275");
    expect(formatUsd(749)).toBe("$749");
  });

  it("exposes exact pack prices to cart and order calculations", () => {
    const tramadol = PRODUCT_BY_ID["tramadol-100"];
    expect(tramadol).toBeDefined();
    expect(priceForPack(tramadol, 60)).toBe(275);
    expect(priceForPack(tramadol, 90)).toBe(325);
  });

  it("keeps nine curated Shop products and removes Aspocdet", () => {
    expect(SHOP_FEATURED_PRODUCT_IDS).toHaveLength(9);
    expect(PRODUCT_CATALOG).toHaveLength(25);
    expect(SHOP_FEATURED_PRODUCT_IDS.every((id) => Boolean(PRODUCT_BY_ID[id]))).toBe(true);
    expect(PRODUCT_CATALOG.some((product) => product.name === "Aspocdet")).toBe(false);
    expect(PRODUCT_CATALOG.some((product) => product.id === "aspocdet-unverified")).toBe(false);
  });
});
