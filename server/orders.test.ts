import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const dbMocks = vi.hoisted(() => ({
  getDeliveryProfile: vi.fn(),
  getAllOrders: vi.fn(),
  getOrdersForUser: vi.fn(),
  getOrderByNumber: vi.fn(),
  insertOrder: vi.fn(),
  updateOrderTracking: vi.fn(),
  upsertDeliveryProfile: vi.fn(),
}));

vi.mock("./db", () => dbMocks);

import { appRouter } from "./routers";

const baseContext = (user?: TrpcContext["user"]): TrpcContext => ({
  user,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
});

const signedInUser = (id: number): NonNullable<TrpcContext["user"]> => ({
  id,
  openId: `user-${id}`,
  name: `User ${id}`,
  email: `user${id}@example.com`,
  loginMethod: "manus",
  role: "user",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
});

describe("account and order privacy", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects account reads for guests", async () => {
    const caller = appRouter.createCaller(baseContext());
    await expect(caller.account.getProfile()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.orders.mine()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("uses the signed-in user id for private order history", async () => {
    dbMocks.getOrdersForUser.mockImplementation(async (userId: number) => [{ userId, orderNumber: `SD-${userId}` }]);
    const caller = appRouter.createCaller(baseContext(signedInUser(42)));
    const result = await caller.orders.mine();
    expect(dbMocks.getOrdersForUser).toHaveBeenCalledWith(42);
    expect(result).toEqual([{ userId: 42, orderNumber: "SD-42" }]);
  });

  it("requires a saved delivery profile before order creation", async () => {
    dbMocks.getDeliveryProfile.mockResolvedValue(null);
    const caller = appRouter.createCaller(baseContext(signedInUser(7)));
    await expect(caller.orders.create({ items: [{ productId: "tramadol-100", quantity: 1 }] })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(dbMocks.insertOrder).not.toHaveBeenCalled();
  });

  it("recalculates totals from the authoritative product catalog", async () => {
    dbMocks.getDeliveryProfile.mockResolvedValue({ id: 1, userId: 7 });
    dbMocks.insertOrder.mockImplementation(async (order) => order);
    const caller = appRouter.createCaller(baseContext(signedInUser(7)));
    const result = await caller.orders.create({ items: [{ productId: "tramadol-100", quantity: 2 }] });
    expect(result?.totalAmount).toBe(550);
    expect(result?.lineItems).toMatchObject([{ productId: "tramadol-100", quantity: 2, unitPrice: 275, lineTotal: 550 }]);
    expect(result?.statusTimeline).toMatchObject([{ status: "placed", label: "Order placed" }]);
    expect(typeof result?.lastUpdatedAt).toBe("number");
  });
});


describe("account.saveProfile", () => {
  it("persists the submitted profile for the signed-in user", async () => {
    const profile = {
      userId: 15,
      id: 3,
      fullName: "Asha Mehta",
      email: "asha@example.com",
      phone: "+91 98765 43210",
      addressLine: "12 Green Park",
      city: "Pune",
      postalCode: "411001",
    };
    dbMocks.upsertDeliveryProfile.mockResolvedValue(profile);
    const caller = appRouter.createCaller(baseContext(signedInUser(15)));
    const result = await caller.account.saveProfile({
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      addressLine: profile.addressLine,
      city: profile.city,
      postalCode: profile.postalCode,
    });
    expect(dbMocks.upsertDeliveryProfile).toHaveBeenCalledWith(15, {
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      addressLine: profile.addressLine,
      city: profile.city,
      postalCode: profile.postalCode,
    });
    expect(result).toEqual(profile);
  });
});


describe("orders tracking", () => {
  beforeEach(() => vi.clearAllMocks());

  it("appends a tracking event and keeps the update server-controlled", async () => {
    dbMocks.getOrderByNumber.mockResolvedValue({
      orderNumber: "SD-2026-TEST",
      userId: 42,
      status: "placed",
      placedAt: 1700000000000,
      lastUpdatedAt: 1700000000000,
      statusTimeline: [{ status: "placed", label: "Order placed", at: 1700000000000 }],
    });
    dbMocks.updateOrderTracking.mockImplementation(async (_orderNumber, update) => update);
    const admin = { ...signedInUser(1), role: "admin" as const };
    const caller = appRouter.createCaller(baseContext(admin));
    const result = await caller.orders.updateStatus({ orderNumber: "SD-2026-TEST", status: "shipped", trackingNumber: "TRACK-123", trackingUrl: "https://carrier.example/track/TRACK-123", note: "Package handed to carrier." });
    expect(dbMocks.updateOrderTracking).toHaveBeenCalledWith("SD-2026-TEST", expect.objectContaining({ status: "shipped", trackingNumber: "TRACK-123", trackingUrl: "https://carrier.example/track/TRACK-123" }));
    expect(result.statusTimeline).toHaveLength(2);
    expect(result.statusTimeline[1]).toMatchObject({ status: "shipped", label: "On the way", note: "Package handed to carrier." });
  });

  it("does not allow a regular user to update delivery status", async () => {
    const caller = appRouter.createCaller(baseContext(signedInUser(42)));
    await expect(caller.orders.updateStatus({ orderNumber: "SD-2026-TEST", status: "shipped" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.getOrderByNumber).not.toHaveBeenCalled();
  });
});


describe("admin tracking controls", () => {
  beforeEach(() => vi.clearAllMocks());

  it("allows an admin to read the status-management list", async () => {
    dbMocks.getAllOrders.mockResolvedValue([{ orderNumber: "SD-ADMIN-1", userId: 8, status: "placed" }]);
    const admin = { ...signedInUser(1), role: "admin" as const };
    const caller = appRouter.createCaller(baseContext(admin));
    const result = await caller.orders.all();
    expect(dbMocks.getAllOrders).toHaveBeenCalledOnce();
    expect(result).toEqual([{ orderNumber: "SD-ADMIN-1", userId: 8, status: "placed" }]);
  });

  it("blocks the management list for regular users", async () => {
    const caller = appRouter.createCaller(baseContext(signedInUser(8)));
    await expect(caller.orders.all()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.getAllOrders).not.toHaveBeenCalled();
  });
});


describe("tracking refresh reads", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the same user-owned timeline safely across repeated refresh reads", async () => {
    const timeline = [{ status: "shipped", label: "On the way", at: 1700000000000 }];
    const order = { userId: 42, orderNumber: "SD-REFRESH-1", status: "shipped", statusTimeline: timeline };
    dbMocks.getOrdersForUser.mockResolvedValue([order]);
    const caller = appRouter.createCaller(baseContext(signedInUser(42)));
    const first = await caller.orders.mine();
    const second = await caller.orders.mine();
    expect(dbMocks.getOrdersForUser).toHaveBeenCalledTimes(2);
    expect(first).toEqual(second);
    expect(first[0]?.statusTimeline).toEqual(timeline);
  });
});
