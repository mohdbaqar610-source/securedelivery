import { describe, expect, it } from "vitest";

describe("Resend credentials", () => {
  it("can authenticate against the Resend send endpoint", async () => {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    const to = process.env.ORDER_OWNER_EMAIL;
    expect(apiKey, "RESEND_API_KEY must be configured").toMatch(/^re_/);
    expect(from, "RESEND_FROM_EMAIL must be configured").toBeTruthy();
    expect(to, "ORDER_OWNER_EMAIL must be configured").toBe("supportusa7@gmail.com");

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: "Securedelivery email configuration test",
        text: "This is a one-time delivery test for the Securedelivery order notification setup.",
      }),
    });

    expect(response.ok, `Resend send test failed with HTTP ${response.status}`).toBe(true);
  }, 15_000);
});
