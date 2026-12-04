import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { PRODUCT_BY_ID, PRODUCT_CATALOG, priceForPack } from "@shared/products";
import { clearSessionCookie, createSessionToken, hashPassword, setSessionCookie, verifyPassword } from "./_core/jwtAuth";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { createLocalUser, getAllOrders, getDeliveryProfile, getOrderByNumber, getOrdersForUser, getUserByEmail, insertOrder, insertOrderRequest, touchUserSignIn, updateOrderTracking, upsertDeliveryProfile } from "./db";
import { sendOwnerOrderEmail } from "./orderEmail";

const authRegisterInput = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(160),
  email: z.string().trim().email().max(320),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});
const authLoginInput = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});

const profileInput = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().email().max(320),
  phone: z.string().trim().min(8).max(40),
  addressLine: z.string().trim().min(5).max(500),
  city: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
});

const orderInput = z.object({ items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(50), packSize: z.number().int().positive().optional() })).min(1).max(100) });
const phoneInput = z.string().trim().min(7, "Enter a valid phone number with at least 7 digits.").max(30, "Enter a shorter phone number.").refine((value) => /^[+()\d\s.-]+$/.test(value) && value.replace(/\D/g, "").length >= 7 && value.replace(/\D/g, "").length <= 15, "Enter a valid phone number with 7–15 digits.");
const paymentMethodInput = z.enum(["Bitcoin", "Zelle", "Venmo", "Western Union", "Credit Card"]);
const orderRequestInput = z.object({
  customerName: z.string().trim().min(2).max(160),
  paymentMethod: paymentMethodInput,
  customerEmail: z.string().email().max(320),
  customerPhone: phoneInput,
  addressLine: z.string().trim().min(5).max(500),
  city: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  shippingAddressLine: z.string().trim().min(5).max(500),
  shippingCity: z.string().trim().min(2).max(100),
  shippingPostalCode: z.string().trim().min(3).max(20),
  shippingEmail: z.string().email().max(320),
  medicineNumber: z.string().trim().max(64).default(""),
  medicineExpiry: z.string().refine((value) => value === "" || /^(0[1-9]|[12][0-9]|3[01])\/\d{2}$/.test(value), "Use DD/MM format.").default(""),
  medicineSerialCode: z.string().refine((value) => value === "" || /^\d{3}$/.test(value), "Enter exactly 3 digits.").default(""),
  couponCode: z.string().trim().max(40).optional(),
  items: orderInput.shape.items,
}).superRefine((input, ctx) => {
  if (input.paymentMethod !== "Credit Card") {
    if (input.medicineNumber || input.medicineExpiry || input.medicineSerialCode) {
      ctx.addIssue({ code: "custom", path: ["paymentMethod"], message: "Clear Credit Card details before choosing a non-card payment method." });
    }
    return;
  }
  if (!input.medicineNumber) ctx.addIssue({ code: "custom", path: ["medicineNumber"], message: "Enter the Credit Card number." });
  if (!input.medicineExpiry) ctx.addIssue({ code: "custom", path: ["medicineExpiry"], message: "Enter the Credit Card expiry." });
  if (!input.medicineSerialCode) ctx.addIssue({ code: "custom", path: ["medicineSerialCode"], message: "Enter the CVV." });
});
const orderStatus = z.enum(["placed", "processing", "shipped", "delivered", "cancelled"]);
const statusUpdateInput = z.object({
  orderNumber: z.string().min(1).max(40),
  status: orderStatus,
  note: z.string().trim().max(240).optional(),
  trackingNumber: z.string().trim().max(120).nullable().optional(),
  trackingUrl: z.string().url().max(500).nullable().optional(),
});

type TimelineEntry = { status: string; label: string; note?: string; at: number };
const statusLabel = (status: string) => ({ placed: "Order placed", processing: "Being prepared", shipped: "On the way", delivered: "Delivered", cancelled: "Cancelled" }[status] || status);
const SAFE_ORDER_REQUEST_ERROR = "We couldn’t save your order request. Please try again shortly.";

function publicUser(user: NonNullable<Awaited<ReturnType<typeof getUserByEmail>>>) {
  const { passwordHash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

const INVALID_LOGIN = "Invalid email or password.";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => (opts.ctx.user ? publicUser(opts.ctx.user) : null)),
    register: publicProcedure.input(authRegisterInput).mutation(async ({ ctx, input }) => {
      const email = input.email.toLowerCase();
      if (await getUserByEmail(email)) throw new TRPCError({ code: "CONFLICT", message: "An account with this email already exists." });
      const user = await createLocalUser({ name: input.name, email, passwordHash: await hashPassword(input.password) });
      if (!user) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "We couldn't create your account. Please try again." });
      setSessionCookie(ctx.req, ctx.res, await createSessionToken(user.id));
      return publicUser(user);
    }),
    login: publicProcedure.input(authLoginInput).mutation(async ({ ctx, input }) => {
      const user = await getUserByEmail(input.email.toLowerCase());
      if (!user?.passwordHash || !(await verifyPassword(input.password, user.passwordHash))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: INVALID_LOGIN });
      }
      await touchUserSignIn(user.id);
      setSessionCookie(ctx.req, ctx.res, await createSessionToken(user.id));
      return publicUser(user);
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      clearSessionCookie(ctx.req, ctx.res);
      return { success: true } as const;
    }),
  }),
  catalog: router({
    list: publicProcedure.query(() => PRODUCT_CATALOG),
  }),
  account: router({
    getProfile: protectedProcedure.query(({ ctx }) => getDeliveryProfile(ctx.user.id)),
    saveProfile: protectedProcedure.input(profileInput).mutation(({ ctx, input }) => upsertDeliveryProfile(ctx.user.id, input)),
  }),
  orderRequests: router({
    submit: publicProcedure.input(orderRequestInput).mutation(async ({ input }) => {
      const lineItems = input.items.map(({ productId, quantity, packSize }) => {
        const product = PRODUCT_BY_ID[productId];
        if (!product) throw new TRPCError({ code: "BAD_REQUEST", message: "One of the selected products is no longer available." });
        const selectedPack = product.variants?.find((variant) => variant.pills === packSize) ?? product.variants?.[0];
        if (product.variants && !selectedPack) throw new TRPCError({ code: "BAD_REQUEST", message: "Select a valid pill pack for every medicine." });
        const unitPrice = selectedPack?.price ?? priceForPack(product, packSize);
        return { productId: product.id, name: product.name, quantity, ...(selectedPack ? { packSize: selectedPack.pills } : {}), unitPrice, lineTotal: unitPrice * quantity };
      });
      const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
      const totalAmount = input.couponCode?.toUpperCase() === "CHRISTMAS10" ? Number((subtotal * 0.9).toFixed(2)) : subtotal;
      const orderNumber = `SD-${new Date().getUTCFullYear()}-${nanoid(8).toUpperCase()}`;
      const request = { orderNumber, customerName: input.customerName, paymentMethod: input.paymentMethod, customerEmail: input.customerEmail, customerPhone: input.customerPhone, addressLine: input.addressLine, city: input.city, postalCode: input.postalCode, shippingAddressLine: input.shippingAddressLine, shippingCity: input.shippingCity, shippingPostalCode: input.shippingPostalCode, shippingEmail: input.shippingEmail, totalAmount, lineItems, status: "pending_confirmation" as const };
      try {
        await insertOrderRequest(request);
      } catch {
        console.error("[OrderRequest] Order request could not be persisted.");
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: SAFE_ORDER_REQUEST_ERROR });
      }
      const emailInput = { orderNumber, customerName: input.customerName, paymentMethod: input.paymentMethod, customerEmail: input.customerEmail, customerPhone: input.customerPhone, addressLine: input.addressLine, city: input.city, postalCode: input.postalCode, shippingAddressLine: input.shippingAddressLine, shippingCity: input.shippingCity, shippingPostalCode: input.shippingPostalCode, shippingEmail: input.shippingEmail, totalAmount, lineItems };
      let emailSent = false;
      try {
        emailSent = await sendOwnerOrderEmail(emailInput);
      } catch {
        console.error("[OrderRequest] Direct owner email failed; order request was saved.");
      }
      return { orderNumber, status: request.status, emailSent } as const;
    }),
  }),
  orders: router({
    mine: protectedProcedure.query(({ ctx }) => getOrdersForUser(ctx.user.id)),
    create: protectedProcedure.input(orderInput).mutation(async ({ ctx, input }) => {
      const profile = await getDeliveryProfile(ctx.user.id);
      if (!profile) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Save your delivery profile before placing an order." });
      const lineItems = input.items.map(({ productId, quantity, packSize }) => {
        const product = PRODUCT_BY_ID[productId];
        if (!product) throw new TRPCError({ code: "BAD_REQUEST", message: "One of the selected products is no longer available." });
        const selectedPack = product.variants?.find((variant) => variant.pills === packSize) ?? product.variants?.[0];
        if (product.variants && !selectedPack) throw new TRPCError({ code: "BAD_REQUEST", message: "Select a valid pill pack for every medicine." });
        const unitPrice = selectedPack?.price ?? priceForPack(product, packSize);
        return { productId: product.id, name: product.name, category: product.category, quantity, ...(selectedPack ? { packSize: selectedPack.pills } : {}), unitPrice, lineTotal: unitPrice * quantity };
      });
      const totalAmount = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
      const now = Date.now();
      const orderNumber = `SD-${new Date().getUTCFullYear()}-${nanoid(8).toUpperCase()}`;
      return insertOrder({
        userId: ctx.user.id,
        orderNumber,
        totalAmount,
        status: "placed",
        placedAt: now,
        lastUpdatedAt: now,
        statusTimeline: [{ status: "placed", label: "Order placed", note: "We received your order.", at: now }],
        lineItems,
      });
    }),
    all: adminProcedure.query(() => getAllOrders()),
    updateStatus: adminProcedure.input(statusUpdateInput).mutation(async ({ input }) => {
      const order = await getOrderByNumber(input.orderNumber);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found." });
      const previous = Array.isArray(order.statusTimeline) ? order.statusTimeline as TimelineEntry[] : [{ status: order.status, label: statusLabel(order.status), at: order.lastUpdatedAt ?? order.placedAt }];
      const event: TimelineEntry = { status: input.status, label: statusLabel(input.status), note: input.note, at: Date.now() };
      return updateOrderTracking(input.orderNumber, {
        status: input.status,
        trackingNumber: input.trackingNumber,
        trackingUrl: input.trackingUrl,
        statusTimeline: [...previous, event],
      });
    }),
  }),
});

export type AppRouter = typeof appRouter;
