import { describe, expect, it, beforeEach } from "vitest";
import { hashPassword, verifyPassword, createSessionToken, readSessionUserId, setSessionCookie } from "./_core/jwtAuth";

beforeEach(() => {
  process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-jwt-auth";
});

describe("JWT authentication helpers", () => {
  it("hashes passwords and rejects the wrong password", async () => {
    const hash = await hashPassword("correct-password");
    expect(hash).not.toBe("correct-password");
    await expect(verifyPassword("correct-password", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
  });

  it("reads a valid user id from the signed session cookie", async () => {
    const token = await createSessionToken(42);
    const req = { headers: { cookie: `app_session_id=${encodeURIComponent(token)}` } } as never;
    await expect(readSessionUserId(req)).resolves.toBe(42);
  });

  it("uses the dedicated deployment secret when the legacy secret is unavailable", async () => {
    const dedicatedSecret = process.env.SECURE_DELIVERY_JWT_SECRET;
    if (!dedicatedSecret) throw new Error("SECURE_DELIVERY_JWT_SECRET is not available in the test environment.");
    delete process.env.JWT_SECRET;
    await expect(createSessionToken(7)).resolves.toEqual(expect.any(String));
    process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-jwt-auth";
  });

  it("sets a secure HttpOnly session cookie", async () => {
    const calls: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];
    const res = { cookie: (name: string, value: string, options: Record<string, unknown>) => calls.push({ name, value, options }) } as never;
    setSessionCookie({ protocol: "https", headers: { "x-forwarded-proto": "https" } } as never, res, "signed-token");
    expect(calls[0]).toMatchObject({ name: "app_session_id", value: "signed-token", options: { httpOnly: true, secure: true, sameSite: "lax", path: "/" } });
  });
});
