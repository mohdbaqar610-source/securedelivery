import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({
  createLocalUser: vi.fn(),
  getAllOrders: vi.fn(),
  getDeliveryProfile: vi.fn(),
  getOrderByNumber: vi.fn(),
  getOrdersForUser: vi.fn(),
  getUserByEmail: vi.fn(),
  getUserById: vi.fn(),
  insertOrder: vi.fn(),
  insertOrderRequest: vi.fn(),
  touchUserSignIn: vi.fn(),
  updateOrderTracking: vi.fn(),
  upsertDeliveryProfile: vi.fn(),
}));

import { appRouter } from "./routers";
import { createSessionToken, hashPassword, readSessionUserId } from "./_core/jwtAuth";
import { createLocalUser, getUserByEmail, getUserById, touchUserSignIn } from "./db";
import { createContext } from "./_core/context";
import type { TrpcContext } from "./_core/context";

const user = {
  id: 7,
  openId: "local_test-user",
  email: "member@example.com",
  name: "Test Member",
  loginMethod: "jwt",
  passwordHash: "$2b$12$LQv3c1yqBWxk6e5Q4c3Q0eY5F6rG1w4jF9P7xX2vZ8nA1bC2dE3fG",
  role: "user" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

function context(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: { "x-forwarded-proto": "https" } } as TrpcContext["req"],
    res: {
      cookie: vi.fn(),
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-jwt-auth";
});

describe("JWT auth router", () => {
  it("registers a user, sets a session, and never returns passwordHash", async () => {
    vi.mocked(getUserByEmail).mockResolvedValueOnce(undefined);
    vi.mocked(createLocalUser).mockResolvedValueOnce(user);
    const result = await appRouter.createCaller(context()).auth.register({ name: "Test Member", email: "Member@example.com", password: "correct-password" });
    expect(result).toMatchObject({ id: 7, email: "member@example.com", name: "Test Member" });
    expect(result).not.toHaveProperty("passwordHash");
  });

  it("logs in a valid user, updates sign-in time, and sets a session cookie", async () => {
    const loginUser = { ...user, passwordHash: await hashPassword("correct-password") };
    vi.mocked(getUserByEmail).mockResolvedValueOnce(loginUser);
    const ctx = context();
    const result = await appRouter.createCaller(ctx).auth.login({ email: "member@example.com", password: "correct-password" });
    expect(result).not.toHaveProperty("passwordHash");
    expect(touchUserSignIn).toHaveBeenCalledWith(7);
    expect((ctx.res.cookie as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith("app_session_id", expect.any(String), expect.objectContaining({ httpOnly: true, secure: true }));
  });

  it("rejects an unknown login without creating a session", async () => {
    vi.mocked(getUserByEmail).mockResolvedValueOnce(undefined);
    await expect(appRouter.createCaller(context()).auth.login({ email: "missing@example.com", password: "wrong-password" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(touchUserSignIn).not.toHaveBeenCalled();
  });

  it("persists the register session into auth.me through the JWT cookie", async () => {
    vi.mocked(getUserByEmail).mockResolvedValueOnce(undefined);
    vi.mocked(createLocalUser).mockResolvedValueOnce(user);
    const ctx = context();
    await appRouter.createCaller(ctx).auth.register({ name: "Test Member", email: "Member@example.com", password: "correct-password" });
    const cookieCall = (ctx.res.cookie as ReturnType<typeof vi.fn>).mock.calls[0];
    const token = cookieCall?.[1] as string;
    const request = { headers: { cookie: `app_session_id=${encodeURIComponent(token)}` } } as never;
    await expect(readSessionUserId(request)).resolves.toBe(7);
    vi.mocked(getUserById).mockResolvedValueOnce(user);
    const requestContext = await createContext({ req: request, res: ctx.res } as never);
    const sessionUser = await appRouter.createCaller(requestContext).auth.me();
    expect(sessionUser).toMatchObject({ id: 7, email: "member@example.com" });
    expect(sessionUser).not.toHaveProperty("passwordHash");
  });

  it("returns a sanitized current user", async () => {
    const result = await appRouter.createCaller({ ...context(), user }).auth.me();
    expect(result).toMatchObject({ id: 7, email: "member@example.com" });
    expect(result).not.toHaveProperty("passwordHash");
  });
});
