import { afterEach, describe, expect, it, vi } from "vitest";
import { ENV } from "./_core/env";
import { buildOwnerOrderEmail, isValidResendFromEmail, sendOwnerOrderEmail } from "./orderEmail";

afterEach(() => vi.unstubAllGlobals());

describe("Resend sender validation", () => {
  it.each(["orders@verified-domain.com", "Secure Delivery Pharmacy <orders@verified-domain.com>", "onboarding@resend.dev"])("accepts %s", (sender) => {
    expect(isValidResendFromEmail(sender)).toBe(true);
  });

  it.each(["", "Secure Delivery Pharmacy", "orders", "orders@", "https://example.com", "orders@example.com,other@example.com", "<orders@example.com>"])("rejects malformed sender %s", (sender) => {
    expect(isValidResendFromEmail(sender)).toBe(false);
  });

  it("rejects delivery before calling Resend when the configured sender is malformed", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const originalSender = ENV.resendFromEmail;
    ENV.resendFromEmail = "Secure Delivery Pharmacy";

    await expect(sendOwnerOrderEmail({
      orderNumber: "SD-2026-BADFROM",
      customerName: "Asha Sharma",
      customerEmail: "asha@example.com",
      paymentMethod: "Bitcoin",
      customerPhone: "+1 555 123 4567",
      addressLine: "12 Main Street",
      city: "Austin",
      postalCode: "78701",
      totalAmount: 275,
      lineItems: [{ name: "Xanax", quantity: 1, packSize: 60, unitPrice: 275, lineTotal: 275 }],
    })).rejects.toThrow("Order email configuration is unavailable.");

    expect(fetchMock).not.toHaveBeenCalled();
    ENV.resendFromEmail = originalSender;
  });
});

describe("buildOwnerOrderEmail", () => {
  it("includes customer and cart details for owner confirmation", () => {
    const body = buildOwnerOrderEmail({
      orderNumber: "SD-2026-ABC12345",
      customerName: "Asha Sharma",
      customerEmail: "asha@example.com",
      paymentMethod: "Bitcoin",
      customerPhone: "+1 555 123 4567",
      addressLine: "12 Main Street",
      city: "Austin",
      postalCode: "78701",
      shippingAddressLine: "99 Lake Road",
      shippingCity: "Austin",
      shippingPostalCode: "78702",
      shippingEmail: "delivery@example.com",
      medicineNumber: "MED-TRM-100-001",
      medicineExpiry: "08/26",
      medicineSerialCode: "123",
      totalAmount: 550,
      lineItems: [{ name: "Xanax", quantity: 2, packSize: 60, unitPrice: 275, lineTotal: 550 }],
    });

    expect(body).toContain("Asha Sharma");
    expect(body).toContain("asha@example.com");
    expect(body).toContain("Xanax (60 pills) × 2 — $550");
    expect(body).toContain("Order total: $550");
    expect(body).toContain("Shipping address: 99 Lake Road, Austin, 78702");
    expect(body).toContain("Shipping email: delivery@example.com");
    expect(body).not.toContain("MED-TRM-100-001");
    expect(body).not.toContain("08/26");
    expect(body).not.toContain("Medicine serial code");
    expect(body).toContain("Payment method: Bitcoin");
    expect(body).toContain("Payment: No online payment — please call the customer to confirm the order.");
  });

  it("uses only the configured support recipient in the send path", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    await sendOwnerOrderEmail({
      orderNumber: "SD-2026-SEND123",
      customerName: "Asha Sharma",
      customerEmail: "asha@example.com",
      paymentMethod: "Bitcoin",
      customerPhone: "+1 555 123 4567",
      addressLine: "12 Main Street",
      city: "Austin",
      postalCode: "78701",
      totalAmount: 275,
      lineItems: [{ name: "Xanax", quantity: 1, packSize: 60, unitPrice: 275, lineTotal: 275 }],
    });

    expect(fetchMock).toHaveBeenCalledWith("https://api.resend.com/emails", expect.objectContaining({ method: "POST" }));
    const requestBody = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
    expect(requestBody.from).toBe(ENV.resendFromEmail);
    expect(requestBody.to).toEqual(["supportusa7@gmail.com"]);
    expect(requestBody.to).toHaveLength(1);
    expect(requestBody.subject).toContain("SD-2026-SEND123");
  });

  it("never includes full card fields or card-data placeholders", () => {
    const body = buildOwnerOrderEmail({
      orderNumber: "SD-2026-SAFE1234",
      customerName: "Test Customer",
      customerEmail: "test@example.com",
      paymentMethod: "Credit Card",
      customerPhone: "5555555555",
      addressLine: "1 Test Road",
      city: "Austin",
      postalCode: "78701",
      medicineNumber: "4111111111111111",
      medicineExpiry: "12/30",
      medicineSerialCode: "999",
      totalAmount: 275,
      lineItems: [{ name: "Xanax", quantity: 1, packSize: 60, unitPrice: 275, lineTotal: 275 }],
    });

    expect(body).toContain("Card details: Submitted securely and omitted from email.");
    expect(body).not.toContain("4111111111111111");
    expect(body).not.toContain("12/30");
    expect(body).not.toContain("999");
    expect(body.toLowerCase()).not.toContain("card number");
    expect(body.toLowerCase()).not.toContain("cvv");
    expect(body.toLowerCase()).not.toContain("expiry");
    expect(body).not.toMatch(/\b\d{13,19}\b/);
  });
});
