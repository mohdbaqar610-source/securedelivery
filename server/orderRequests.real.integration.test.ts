import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { orderRequests } from "../drizzle/schema";
import { appRouter } from "./routers";
import { getDb } from "./db";
import type { TrpcContext } from "./_core/context";

const runRealIntegration = process.env.RUN_REAL_ORDER_REQUEST_INTEGRATION === "1";
const context: TrpcContext = {
  user: undefined,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: { clearCookie: () => undefined } as unknown as TrpcContext["res"],
};

describe.skipIf(!runRealIntegration)("real orderRequests.submit integration", () => {
  it("submits and persists a valid card-free order request", async () => {
    const result = await appRouter.createCaller(context).orderRequests.submit({
      customerName: "Integration Checkout",
      paymentMethod: "Bitcoin",
      customerEmail: "integration-checkout@example.com",
      customerPhone: "+1 202 555 0199",
      addressLine: "12 Integration Street",
      city: "Austin",
      postalCode: "78701",
      shippingAddressLine: "12 Integration Street",
      shippingCity: "Austin",
      shippingPostalCode: "78701",
      shippingEmail: "integration-checkout@example.com",
      medicineNumber: "",
      medicineExpiry: "",
      medicineSerialCode: "",
      items: [{ productId: "tramadol-100", quantity: 1, packSize: 60 }],
    });

    try {
      expect(result.status).toBe("pending_confirmation");
      expect(result.emailSent).toBe(true);

      const db = await getDb();
      expect(db).toBeTruthy();
      const persisted = await db!.select({ customerName: orderRequests.customerName, customerEmail: orderRequests.customerEmail, totalAmount: orderRequests.totalAmount })
        .from(orderRequests)
        .where(eq(orderRequests.orderNumber, result.orderNumber))
        .limit(1);

      expect(persisted[0]).toMatchObject({ customerName: "Integration Checkout", customerEmail: "integration-checkout@example.com", totalAmount: 275 });
      expect(persisted[0]).not.toHaveProperty("medicineNumber");
      expect(persisted[0]).not.toHaveProperty("medicineExpiry");
      expect(persisted[0]).not.toHaveProperty("medicineSerialCode");
    } finally {
      const db = await getDb();
      if (db) await db.delete(orderRequests).where(eq(orderRequests.orderNumber, result.orderNumber));
    }
  });
});
