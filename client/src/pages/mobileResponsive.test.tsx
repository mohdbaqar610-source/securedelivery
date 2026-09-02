// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false, logout: vi.fn() }),
}));

import { Shell } from "./Home";

describe("mobile storefront shell", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/shop");
    localStorage.clear();
  });

  afterEach(() => cleanup());

  it("opens the navigation drawer without removing the primary routes", () => {
    render(<Shell><main>Storefront</main></Shell>);

    const navigation = document.querySelector(".main-nav");
    expect(navigation?.className).not.toContain("open");

    fireEvent.click(screen.getByRole("button", { name: "Toggle navigation" }));

    expect(navigation?.className).toContain("open");
    expect(screen.getByRole("link", { name: "All Products" }).getAttribute("href")).toBe("/all-products");
    expect(screen.getByRole("link", { name: "Shipping Policy" }).getAttribute("href")).toBe("/shipping");
  });

  it("opens a focused product search overlay with medicine-focused guidance", () => {
    render(<Shell><main>Storefront</main></Shell>);

    fireEvent.click(screen.getByRole("button", { name: "Search products" }));

    const searchInput = screen.getByPlaceholderText("Search medicines...");
    expect(document.activeElement).toBe(searchInput);
    expect(screen.getByText("Search by product name, category, or description.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Close search" }));
    expect(screen.queryByPlaceholderText("Search medicines...")).toBeNull();
  });

  it("submits a medicine query through the overlay to the filtered catalog route", () => {
    render(<Shell><main>Storefront</main></Shell>);

    fireEvent.click(screen.getByRole("button", { name: "Search products" }));
    fireEvent.change(screen.getByPlaceholderText("Search medicines..."), { target: { value: "tramadol" } });
    fireEvent.submit(screen.getByPlaceholderText("Search medicines...").closest("form")!);

    expect(window.location.pathname).toBe("/all-products");
    expect(window.location.search).toBe("?search=tramadol");
    expect(screen.queryByPlaceholderText("Search medicines...")).toBeNull();
  });

  it("navigates footer shop, support, company, and category links on the first click", () => {
    render(<Shell><main>Storefront</main></Shell>);
    const footer = within(document.querySelector("footer")!);

    const footerLinks = [
      ["All categories", "/shop"],
      ["All products", "/all-products"],
      ["Best sellers", "/shop"],
      ["Shipping policy", "/shipping"],
      ["FAQ's", "/faq"],
      ["Testimonials", "/testimonials"],
      ["About us", "/about"],
      ["Privacy policy", "/privacy"],
      ["Terms of service", "/terms"],
      ["Tramadol", "/medicine/tramadol?strength=100%20mg"],
    ] as const;

    for (const [name, href] of footerLinks) {
      const link = footer.getByRole("link", { name });
      expect(link.getAttribute("href")).toBe(href);
      fireEvent.click(link);
      expect(window.location.pathname + window.location.search).toBe(href);
      window.history.replaceState({}, "", "/shop");
    }
  });

  it("navigates every rendered footer category medicine row on the first click", () => {
    render(<Shell><main>Storefront</main></Shell>);
    const categoryLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>("footer .footer-medicine-link"));

    expect(categoryLinks.length).toBeGreaterThan(0);
    for (const link of categoryLinks) {
      const href = link.getAttribute("href");
      expect(href).toBeTruthy();
      fireEvent.click(link);
      expect(window.location.pathname + window.location.search).toBe(new URL(href!, window.location.origin).pathname + new URL(href!, window.location.origin).search);
      window.history.replaceState({}, "", "/shop");
    }
  });
});
