import { describe, expect, it } from "vitest";

describe("Resend configuration", () => {
  it("accepts the configured API key", async () => {
    const apiKey = process.env.RESEND_API_KEY;
    expect(apiKey, "RESEND_API_KEY must be configured").toMatch(/^re_/);

    const response = await fetch("https://api.resend.com/domains", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    const body = await response.text();
    expect([200, 401]).toContain(response.status);
    if (response.status === 401) expect(body).toContain("restricted_api_key");
  }, 15000);
});
