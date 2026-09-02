import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { PRODUCT_CATALOG } from "../shared/products";
import type { TrpcContext } from "./_core/context";

const context = { user: undefined, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] } satisfies TrpcContext;

describe("catalog.list", () => {
  it("returns the restored typed pharmacy catalog through tRPC", async () => {
    const result = await appRouter.createCaller(context).catalog.list();
    expect(result).toHaveLength(PRODUCT_CATALOG.length);
    expect(result.find((product) => product.id === "tramadol-100")?.variants?.[0]).toEqual({ pills: 60, price: 275 });
    expect(result.some((product) => product.name === "Aspocdet")).toBe(false);
  });
});
