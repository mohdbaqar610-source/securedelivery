import { describe, expect, it } from "vitest";
import { ENV } from "./_core/env";
import { buildOwnerOrderEmail } from "./orderEmail";

describe("owner order email configuration", () => {
  it("uses the configured supportusa7@gmail.com destination", () => {
    expect(ENV.orderOwnerEmail).toBe("supportusa7@gmail.com");

    const body = buildOwnerOrderEmail({
      orderNumber: "SD-2026-EMAIL123",
      customerName: "Customer",
      customerEmail: "customer@example.com",
      paymentMethod: "Bitcoin",
      customerPhone: "5555555555",
      addressLine: "1 Main Street",
      city: "Austin",
      postalCode: "78701",
      totalAmount: 275,
      lineItems: [{ name: "Xanax", quantity: 1, packSize: 60, unitPrice: 275, lineTotal: 275 }],
    });

    expect(body).toContain("customer@example.com");
    expect(body).toContain("Payment method: Bitcoin");
    expect(body).toContain("Medicines ordered");
    expect(body).not.toMatch(/card number|expiry|cvv/i);
  });
});
