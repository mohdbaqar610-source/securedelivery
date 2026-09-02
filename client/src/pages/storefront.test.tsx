// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const { submitRequestMock } = vi.hoisted(() => ({ submitRequestMock: vi.fn() }));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    orderRequests: { submit: { useMutation: () => ({ mutateAsync: submitRequestMock, isPending: false }) } },
  },
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false, logout: vi.fn() }),
}));

import { Storefront, CartContent, orderRequestErrorMessage } from "./Home";
import { PRODUCT_CATALOG } from "@shared/products";
import MedicinePage from "./Medicine";
import { AboutPage, ShippingPage, TermsPage } from "./Info";

const setBrowserPath = (path: string) => {
  window.history.replaceState({}, "", path);
};

describe("storefront page rendering and interactions", () => {
  beforeEach(() => setBrowserPath("/"));
  afterEach(() => cleanup());

  it("renders the Home doctor section, unique categories, and nine medicine examples", () => {
    render(<Storefront />);
    expect(screen.getByAltText("Doctor providing a pharmacy consultation")).toBeTruthy();
    expect(document.querySelector<HTMLImageElement>("header .logo-mark")?.getAttribute("src")).toBe("/manus-storage/securedelivery-logo_92acb2d0.svg");
    expect(document.querySelectorAll<HTMLImageElement>(".home-medicine-card img").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Medicine categories")).toBeTruthy();
    expect(screen.getByText("Move through the pharmacy directory")).toBeTruthy();
    const categoryLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>(".category-marquee-item"));
    const primaryCategoryLinks = categoryLinks.filter((link) => link.getAttribute("aria-hidden") !== "true");
    const categoryNames = primaryCategoryLinks.map((link) => link.textContent?.replace("✦", "").trim());
    expect(categoryLinks).toHaveLength(48);
    expect(primaryCategoryLinks).toHaveLength(24);
    expect(new Set(categoryNames).size).toBe(24);
    expect(categoryLinks.filter((link) => link.getAttribute("aria-hidden") === "true")).toHaveLength(24);
    expect(document.querySelectorAll(".home-medicine-card")).toHaveLength(9);
    expect(new Set(Array.from(document.querySelectorAll(".home-medicine-card h3")).map((heading) => heading.textContent)).size).toBe(9);
    expect(screen.queryByText("Aspocdet")).toBeNull();
    expect(screen.queryByText("Complete product directory")).toBeNull();
    expect(screen.queryByRole("link", { name: /View all medicines/i })).toBeNull();
    expect(screen.queryByText("(323) 328-7708")).toBeNull();
    expect(screen.queryByText("www.pillsbestshop.com")).toBeNull();
  });

  it("renders unique footer medicine names without strength suffixes", () => {
    render(<Storefront />);
    const footerLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>("footer .footer-medicine-link"));
    const labels = footerLinks.map((link) => link.textContent?.trim() || "");
    expect(footerLinks).toHaveLength(24);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.every((label) => !/\b\d+(?:\/\d+)?\s*mg\b|Standard pack/i.test(label))).toBe(true);
  });

  it("removes the homepage CTA buttons without removing the hero content", () => {
    render(<Storefront />);
    expect(screen.getByText("Reliable pharmacy care for everyday needs.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Browse pharmacy picks/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /View full catalog/i })).toBeNull();
  });

  it("uses Securedelivery branding on informational pages", () => {
    render(<AboutPage />);
    expect(screen.getByText(/We built Securedelivery/)).toBeTruthy();
    expect(document.querySelector(".about-visual img")).toBeNull();
    expect(screen.queryByText(/Purdue Pharm/i)).toBeNull();
    cleanup();

    render(<ShippingPage />);
    expect(screen.getByText(/every Securedelivery order/i)).toBeTruthy();
    expect(screen.queryByText(/Purdue Pharm/i)).toBeNull();
    cleanup();

    render(<TermsPage />);
    expect(screen.getByText(/Securedelivery’s storefront/i)).toBeTruthy();
    expect(screen.queryByText(/Purdue Pharm/i)).toBeNull();
  });

  it("closes the top-right hamburger after choosing a navigation link", () => {
    setBrowserPath("/shop");
    render(<Storefront />);
    const navigationToggle = screen.getByRole("button", { name: "Toggle navigation" });
    fireEvent.click(navigationToggle);
    expect(document.querySelector("nav.main-nav")?.classList.contains("open")).toBe(true);
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    expect(document.querySelector("nav.main-nav")?.classList.contains("open")).toBe(false);
  });

  it("renders nine distinct medicine cards on Shop", () => {
    setBrowserPath("/shop");
    render(<Storefront />);
    expect(screen.queryByText("Showing 6 catalog entries")).toBeNull();
    expect(screen.queryByText("Sort by")).toBeNull();
    expect(screen.getByRole("button", { name: /categories/i })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /categories/i }));
    expect(screen.getByLabelText("Medicine categories")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /View .* details/ })).toHaveLength(9);
    expect(screen.queryByText("Aspocdet")).toBeNull();
    expect(screen.queryByText("Pharmacy catalog item")).toBeNull();
  });

  it("renders one card per medicine on All Products", () => {
    setBrowserPath("/all-products");
    render(<Storefront />);
    expect(screen.getByText("Complete product directory")).toBeTruthy();
    expect(screen.queryByText("Find your everyday essentials")).toBeNull();
    expect(screen.getByRole("button", { name: /categories/i })).toBeTruthy();
    expect(screen.queryByText("Sort by")).toBeNull();
    expect(screen.queryByText("Showing 24 catalog entries")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /categories/i }));
    expect(screen.getByLabelText("Medicine categories")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "All" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Medicines" })).toBeNull();
    expect(screen.getAllByRole("link", { name: /View .* details/ })).toHaveLength(24);
    expect(screen.queryByText("Aspocdet")).toBeNull();
  });

  it("renders medicine verification fields without collecting payment-card fields", () => {
    const product = PRODUCT_CATALOG[0];
    localStorage.setItem("securedelivery-cart-v2", JSON.stringify([{ productId: product.id, quantity: 1, packSize: product.variants?.[0]?.pills }]));
    render(<CartContent />);
    fireEvent.click(screen.getByRole("radio", { name: /Credit Card/ }));

    expect(screen.getByLabelText("Full name")).toBeTruthy();
    expect(screen.getByLabelText("Phone number")).toBeTruthy();
    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(screen.getByLabelText("Billing address")).toBeTruthy();
    expect(screen.getByLabelText("Billing city")).toBeTruthy();
    expect(screen.getByLabelText("Billing postal code")).toBeTruthy();
    expect(screen.getByLabelText("Shipping address")).toBeTruthy();
    expect(screen.getByLabelText("Shipping city")).toBeTruthy();
    expect(screen.getByLabelText("Shipping postal code")).toBeTruthy();
    expect((screen.getByRole("checkbox", { name: "Shipping address is the same as billing" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText("No online payment")).toBeTruthy();
    expect(screen.getByText("US-US free")).toBeTruthy();
    expect(screen.getByLabelText("Credit Card number")).toBeTruthy();
    expect(screen.getByLabelText("Credit Card expiry (DD/MM)")).toBeTruthy();
    expect(screen.getByLabelText("CVV")).toBeTruthy();
    expect(screen.queryByLabelText("Number")).toBeNull();
    expect(screen.queryByLabelText("MM/YY")).toBeNull();
  });

  it("submits only customer and delivery details in the order payload", async () => {
    const product = PRODUCT_CATALOG[0];
    localStorage.setItem("securedelivery-cart-v2", JSON.stringify([{ productId: product.id, quantity: 2, packSize: product.variants?.[0]?.pills }]));
    submitRequestMock.mockResolvedValue({ orderNumber: "SD-2026-TEST", status: "pending_confirmation", emailSent: true });
    render(<CartContent />);
    fireEvent.click(screen.getByRole("radio", { name: /Credit Card/ }));

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Asha Sharma" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+1 555 123 4567" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "asha@example.com" } });
    fireEvent.change(screen.getByLabelText("Billing address"), { target: { value: "12 Main Street" } });
    fireEvent.change(screen.getByLabelText("Billing city"), { target: { value: "Austin" } });
    fireEvent.change(screen.getByLabelText("Billing postal code"), { target: { value: "78701" } });
    fireEvent.change(screen.getByLabelText("Credit Card number"), { target: { value: "MED-TRM-100-001" } });
    fireEvent.change(screen.getByLabelText("Credit Card expiry (DD/MM)"), { target: { value: "08/26" } });
    fireEvent.change(screen.getByLabelText("CVV"), { target: { value: "123" } });
    fireEvent.submit(screen.getByRole("button", { name: "Place order" }).closest("form")!);
    await vi.waitFor(() => expect(submitRequestMock).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(screen.getByText("Order request SD-2026-TEST received. The owner will call you to confirm the order.")).toBeTruthy());

    const payload = submitRequestMock.mock.calls[0]?.[0];
    expect(payload).toMatchObject({ customerName: "Asha Sharma", customerEmail: "asha@example.com", customerPhone: "+1 555 123 4567", addressLine: "12 Main Street", city: "Austin", postalCode: "78701", shippingAddressLine: "12 Main Street", shippingCity: "Austin", shippingPostalCode: "78701", shippingEmail: "asha@example.com", medicineNumber: "MED-TRM-100-001", medicineExpiry: "08/26", medicineSerialCode: "123" });

    expect(payload.items).toHaveLength(1);
  });

  it("copies billing into shipping and allows a different shipping address", () => {
    const product = PRODUCT_CATALOG[0];
    localStorage.setItem("securedelivery-cart-v2", JSON.stringify([{ productId: product.id, quantity: 1, packSize: product.variants?.[0]?.pills }]));
    render(<CartContent />);

    fireEvent.change(screen.getByLabelText("Billing address"), { target: { value: "12 Main Street" } });
    fireEvent.change(screen.getByLabelText("Billing city"), { target: { value: "Austin" } });
    fireEvent.change(screen.getByLabelText("Billing postal code"), { target: { value: "78701" } });
    expect((screen.getByLabelText("Shipping address") as HTMLTextAreaElement).value).toBe("12 Main Street");
    expect((screen.getByLabelText("Shipping city") as HTMLInputElement).value).toBe("Austin");
    expect((screen.getByLabelText("Shipping postal code") as HTMLInputElement).value).toBe("78701");
    expect((screen.getByLabelText("Shipping address") as HTMLTextAreaElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("checkbox", { name: "Shipping address is the same as billing" }));
    expect((screen.getByLabelText("Shipping address") as HTMLTextAreaElement).disabled).toBe(false);
    fireEvent.change(screen.getByLabelText("Shipping address"), { target: { value: "99 Lake Road" } });
    expect((screen.getByLabelText("Billing address") as HTMLTextAreaElement).value).toBe("12 Main Street");
    expect((screen.getByLabelText("Shipping address") as HTMLTextAreaElement).value).toBe("99 Lake Road");
  });

  it("shows a friendly phone validation message instead of raw Zod JSON", async () => {
    const product = PRODUCT_CATALOG[0];
    localStorage.setItem("securedelivery-cart-v2", JSON.stringify([{ productId: product.id, quantity: 1, packSize: product.variants?.[0]?.pills }]));
    submitRequestMock.mockRejectedValue(new Error(JSON.stringify([{ path: ["customerPhone"], message: "Too small: expected string to have >=8 characters" }])));
    render(<CartContent />);

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Asha Sharma" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "1234" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "asha@example.com" } });
    fireEvent.change(screen.getByLabelText("Billing address"), { target: { value: "12 Main Street" } });
    fireEvent.change(screen.getByLabelText("Billing city"), { target: { value: "Austin" } });
    fireEvent.change(screen.getByLabelText("Billing postal code"), { target: { value: "78701" } });
    fireEvent.submit(screen.getByRole("button", { name: "Place order" }).closest("form")!);

    await vi.waitFor(() => expect(screen.getByText("Enter a valid phone number with 7–15 digits, for example +1 (555) 123-4567.")).toBeTruthy());
    expect(screen.queryByText(/Too small: expected/)).toBeNull();
    expect(orderRequestErrorMessage(new Error("generic failure"))).toContain("We couldn't send your order request");
  });

  it("navigates to a medicine detail route when a medicine card is activated", () => {
    setBrowserPath("/all-products");
    render(<Storefront />);
    fireEvent.click(screen.getByRole("link", { name: "View Tramadol details" }));
    expect(window.location.pathname).toBe("/medicine/tramadol");
    expect(window.location.search).toBe("?strength=100%20mg");
  });

  it("updates the selected MG and pill pack on the medicine detail page", () => {
    setBrowserPath("/medicine/xanax?strength=1%20mg");
    render(<MedicinePage />);

    const strengthSelect = screen.getByRole("combobox", { name: "Strength / MG" });
    fireEvent.change(strengthSelect, { target: { value: "2 mg" } });
    expect(screen.getByText("Xanax · 2 mg · 60 pills")).toBeTruthy();

    const largerPackButton = screen.getByText("$429").closest("button");
    expect(largerPackButton).not.toBeNull();
    fireEvent.click(largerPackButton!);
    const selectedSummary = screen.getByText("Xanax · 2 mg · 180 pills").closest(".medicine-selection-summary");
    expect(selectedSummary?.querySelector(".medicine-selection-price")?.textContent).toBe("$429");
    expect(screen.getByRole("link", { name: "Go to checkout →" }).getAttribute("href")).toBe("/cart");
  });
});


describe("complete shopping-flow regressions", () => {
  beforeEach(() => {
    localStorage.clear();
    setBrowserPath("/");
  });

  afterEach(() => cleanup());

  it("adds the selected product-detail pack to the persisted cart", () => {
    setBrowserPath("/medicine/tramadol?strength=100%20mg");
    render(<MedicinePage />);

    fireEvent.click(screen.getByRole("button", { name: "Add selected pack →" }));

    expect(JSON.parse(localStorage.getItem("securedelivery-cart-v2") || "[]")).toEqual([
      { productId: "tramadol-100", quantity: 1, packSize: 60 },
    ]);
  });

  it("recalculates totals and removes a cart item through visible controls", () => {
    localStorage.setItem("securedelivery-cart-v2", JSON.stringify([{ productId: "tramadol-100", quantity: 2, packSize: 60 }]));
    render(<CartContent />);

    expect(screen.getAllByText("$550").length).toBeGreaterThanOrEqual(2);
    const quantityButtons = document.querySelectorAll(".quantity-control button");
    fireEvent.click(quantityButtons[1]);
    expect(screen.getAllByText("$825").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText("Your cart is empty")).toBeTruthy();
  });

  it("deduplicates a multi-strength medicine in search results", () => {
    setBrowserPath("/all-products?search=xanax");
    render(<Storefront />);

    expect(screen.getAllByRole("link", { name: /View .* details/ })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "View Xanax details" })).toBeTruthy();
  });

  it("filters the complete catalog from a submitted search query", () => {
    setBrowserPath("/all-products?search=tramadol");
    render(<Storefront />);

    expect(screen.getAllByRole("link", { name: /View .* details/ })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "View Tramadol details" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "View Tapentadol details" })).toBeNull();
  });
});
