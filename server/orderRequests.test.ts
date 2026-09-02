import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  insertOrderRequest: vi.fn(),
  sendOwnerOrderEmail: vi.fn(),
  buildOwnerOrderEmail: vi.fn(() => "safe owner email body"),
  notifyOwner: vi.fn(),
  safeOrderEmailError: "Order requests are temporarily unavailable. Please contact us or try again shortly.",
}));

vi.mock("./db", () => ({ insertOrderRequest: mocks.insertOrderRequest }));
vi.mock("./orderEmail", () => ({
  SAFE_ORDER_EMAIL_ERROR: mocks.safeOrderEmailError,
  buildOwnerOrderEmail: mocks.buildOwnerOrderEmail,
  sendOwnerOrderEmail: mocks.sendOwnerOrderEmail,
}));
vi.mock("./_core/notification", () => ({ notifyOwner: mocks.notifyOwner }));

import { appRouter } from "./routers";

const context = (): TrpcContext => ({
  user: undefined,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
});

const medicineOrderFields = {
  paymentMethod: "Credit Card" as const,
  shippingAddressLine: "12 Main Street",
  shippingCity: "Austin",
  shippingPostalCode: "78701",
  shippingEmail: "asha@example.com",
  medicineNumber: "MED-TRM-100-001",
  medicineExpiry: "08/26",
  medicineSerialCode: "123",
};

describe("orderRequests.submit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.insertOrderRequest.mockImplementation(async (request) => request);
    mocks.sendOwnerOrderEmail.mockResolvedValue(true);
  });

  it("accepts a formatted international phone number", async () => {
    const caller = appRouter.createCaller(context());
    await caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 (202) 555-0147", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", ...medicineOrderFields, items: [{ productId: "tramadol-100", quantity: 1 }] });
    expect(mocks.insertOrderRequest).toHaveBeenCalledOnce();
  });

  it("accepts Zelle without requiring card details", async () => {
    const caller = appRouter.createCaller(context());
    await caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 (202) 555-0147", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", paymentMethod: "Zelle", shippingAddressLine: "12 Main Street", shippingCity: "Austin", shippingPostalCode: "78701", shippingEmail: "asha@example.com", medicineNumber: "", medicineExpiry: "", medicineSerialCode: "", items: [{ productId: "tramadol-100", quantity: 1 }] });
    expect(mocks.insertOrderRequest).toHaveBeenCalledOnce();
  });

  it("requires the existing card fields only for Credit Card", async () => {
    const caller = appRouter.createCaller(context());
    await expect(caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 (202) 555-0147", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", paymentMethod: "Credit Card", shippingAddressLine: "12 Main Street", shippingCity: "Austin", shippingPostalCode: "78701", shippingEmail: "asha@example.com", medicineNumber: "", medicineExpiry: "", medicineSerialCode: "", items: [{ productId: "tramadol-100", quantity: 1 }] })).rejects.toThrow(/Credit Card number/i);
  });

  it("rejects stale card details when Zelle is selected", async () => {
    const caller = appRouter.createCaller(context());
    await expect(caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 (202) 555-0147", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", paymentMethod: "Zelle", shippingAddressLine: "12 Main Street", shippingCity: "Austin", shippingPostalCode: "78701", shippingEmail: "asha@example.com", medicineNumber: "4111111111111111", medicineExpiry: "08/26", medicineSerialCode: "123", items: [{ productId: "tramadol-100", quantity: 1 }] })).rejects.toThrow(/non-card payment method/i);
    expect(mocks.insertOrderRequest).not.toHaveBeenCalled();
  });

  it("persists only customer and cart data without payment-card fields", async () => {
    const caller = appRouter.createCaller(context());
    await caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 (202) 555-0147", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", ...medicineOrderFields, items: [{ productId: "tramadol-100", quantity: 1 }] });
    const stored = mocks.insertOrderRequest.mock.calls[0]?.[0];
    expect(stored).toMatchObject({ customerName: "Asha Sharma", customerEmail: "asha@example.com", city: "Austin", postalCode: "78701" });
    expect(stored).not.toHaveProperty("shippingNumber");
    expect(stored).not.toHaveProperty("shippingExpiry");
    expect(stored).not.toHaveProperty("shippingCode");
    expect(mocks.sendOwnerOrderEmail).toHaveBeenCalledOnce();
  });

  it("returns a safe error when order request persistence fails", async () => {
    mocks.insertOrderRequest.mockRejectedValue(new Error("Failed query: sensitive SQL and customer data"));
    const caller = appRouter.createCaller(context());

    await expect(caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 (202) 555-0147", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", ...medicineOrderFields, items: [{ productId: "tramadol-100", quantity: 1 }] })).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR", message: "We couldn’t save your order request. Please try again shortly." });
    expect(mocks.sendOwnerOrderEmail).not.toHaveBeenCalled();
  });

  it("rejects short and non-phone values with a clear validation error", async () => {
    const caller = appRouter.createCaller(context());
    await expect(caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "1234", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", ...medicineOrderFields, items: [{ productId: "tramadol-100", quantity: 1 }] })).rejects.toThrow(/valid phone number/i);
    await expect(caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "call-me-now", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", ...medicineOrderFields, items: [{ productId: "tramadol-100", quantity: 1 }] })).rejects.toThrow(/valid phone number/i);
    expect(mocks.insertOrderRequest).not.toHaveBeenCalled();
  });

  it("keeps a saved order successful when direct owner delivery fails", async () => {
    mocks.sendOwnerOrderEmail.mockRejectedValue(new Error("Resend unavailable"));
    const caller = appRouter.createCaller(context());
    const result = await caller.orderRequests.submit({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 (202) 555-0147", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", ...medicineOrderFields, items: [{ productId: "tramadol-100", quantity: 1 }] });
    expect(result.status).toBe("pending_confirmation");
    expect(result.emailSent).toBe(false);
    expect(mocks.insertOrderRequest).toHaveBeenCalledOnce();
    expect(mocks.notifyOwner).not.toHaveBeenCalled();
  });

  it("persists customer/cart data and sends a card-free owner payload", async () => {
    const caller = appRouter.createCaller(context());
    const result = await caller.orderRequests.submit({
      customerName: "Asha Sharma",
      customerEmail: "asha@example.com",
      customerPhone: "+1 (202) 555-0147",
      addressLine: "12 Main Street",
      city: "Austin",
      postalCode: "78701",
      ...medicineOrderFields,
      items: [{ productId: "tramadol-100", quantity: 2 }],
    });

    expect(result.status).toBe("pending_confirmation");
    expect(mocks.insertOrderRequest).toHaveBeenCalledOnce();
    const stored = mocks.insertOrderRequest.mock.calls[0]?.[0];
    expect(stored).toMatchObject({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 (202) 555-0147", city: "Austin", postalCode: "78701", totalAmount: 550 });
    expect(stored.lineItems).toMatchObject([{ name: "Tramadol", quantity: 2, unitPrice: 275, lineTotal: 550 }]);
    expect(Object.keys(stored)).not.toContain("cardNumber");
    expect(Object.keys(stored)).not.toContain("expiry");
    expect(Object.keys(stored)).not.toContain("cvv");
    expect(stored).not.toHaveProperty("medicineNumber");
    expect(stored).not.toHaveProperty("medicineExpiry");
    expect(stored).not.toHaveProperty("medicineSerialCode");
    expect(mocks.sendOwnerOrderEmail).toHaveBeenCalledWith(expect.objectContaining({ customerEmail: "asha@example.com", shippingEmail: "asha@example.com", totalAmount: 550 }));
    expect(mocks.sendOwnerOrderEmail.mock.calls[0]?.[0]).not.toHaveProperty("medicineNumber");
    expect(mocks.sendOwnerOrderEmail.mock.calls[0]?.[0]).not.toHaveProperty("medicineExpiry");
    expect(mocks.sendOwnerOrderEmail.mock.calls[0]?.[0]).not.toHaveProperty("medicineSerialCode");
    expect(mocks.notifyOwner).not.toHaveBeenCalled();
  });
});
