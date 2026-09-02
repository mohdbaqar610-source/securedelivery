// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false, error: null, isAuthenticated: false, logout: vi.fn() }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    orderRequests: {
      submit: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
    },
  },
}));

import ContactPage from "./Contact";

afterEach(() => cleanup());

describe("Contact page", () => {
  it("renders the supplied contact details and message form", () => {
    render(<ContactPage />);

    expect(screen.getByRole("heading", { name: "Contact Us" })).toBeTruthy();
    expect(screen.getAllByText("2313 Chico Ave, South El Monte, CA 91733").length).toBeGreaterThan(0);
    expect(screen.getAllByText("supportusa7@gmail.com").length).toBeGreaterThan(0);
    expect(screen.queryByText("(323) 328-7708")).toBeNull();
    expect(screen.queryByText("www.pillsbestshop.com")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Full name" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Email address" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Message" })).toBeTruthy();
  });

  it("shows the success state after submitting a valid contact message", () => {
    render(<ContactPage />);

    fireEvent.change(screen.getByRole("textbox", { name: "Full name" }), { target: { value: "Test Customer" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Email address" }), { target: { value: "test@example.com" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), { target: { value: "Please help with my order." } });
    fireEvent.submit(screen.getByRole("button", { name: "Send message" }).closest("form")!);

    expect(screen.getByRole("status").textContent).toContain("Thanks for reaching out. We received your message and will contact you soon.");
  });
});
