// @vitest-environment jsdom

import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const setData = vi.fn();
const authState = vi.hoisted(() => ({ user: null as { id: number; email: string; name: string; role: "user" } | null, loading: false, logout: vi.fn() }));
const profileData = { fullName: "Test Member", email: "member@example.com", phone: "+1 555 555 5555", addressLine: "1 Main Street", city: "Austin", postalCode: "78701" };
const emptyOrders = [];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ auth: { me: { setData, invalidate: vi.fn() } } }),
    auth: {
      me: { useQuery: () => ({ data: authState.user, isLoading: false, isError: false, error: null }) },
      login: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) },
      register: { useMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }) },
    },
    account: {
      getProfile: { useQuery: () => ({ data: profileData, isLoading: false, isError: false }) },
      saveProfile: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }) },
    },
    orders: { mine: { useQuery: () => ({ data: emptyOrders, isLoading: false, isError: false, refetch: vi.fn(), isFetching: false }) } },
  },
}));

vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => authState }));

import { AccountPage } from "./Home";

afterEach(() => { authState.user = null; cleanup(); });

describe("JWT account UI", () => {
  it("shows login and registration controls instead of OAuth", () => {
    render(<AccountPage />);
    expect(screen.getByRole("heading", { name: "Sign in to continue" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in securely" })).toBeTruthy();
    expect(screen.queryByText(/OAuth/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Need an account? Create one" }));
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeTruthy();
    expect(screen.getByLabelText("Full name")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create account" })).toBeTruthy();
  });

  it("renders the authenticated account view from the session user", () => {
    authState.user = { id: 7, email: "member@example.com", name: "Test Member", role: "user" };
    render(<AccountPage />);
    expect(screen.getByRole("heading", { name: "My account" })).toBeTruthy();
    expect(screen.getAllByText("Test Member").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Delivery profile")).toBeTruthy();
  });
});
