import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { deliveryProfiles, InsertDeliveryProfile, InsertOrderRequest, InsertUser, orders, orderRequests, users } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { normalizeLineItems, normalizeTimeline, orderStatusLabel, OrderStatus, TrackedOrder } from "@shared/orders";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try { _db = drizzle(process.env.DATABASE_URL); }
    catch (error) { console.warn("[Database] Failed to connect:", error); _db = null; }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  (['name', 'email', 'loginMethod', 'passwordHash'] as const).forEach((field) => {
    if (user[field] !== undefined) { values[field] = user[field] ?? null; updateSet[field] = user[field] ?? null; }
  });
  values.lastSignedIn = user.lastSignedIn ?? new Date();
  updateSet.lastSignedIn = values.lastSignedIn;
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  return result[0];
}

export async function createLocalUser(input: { name: string; email: string; passwordHash: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const openId = `local_${crypto.randomUUID()}`;
  await db.insert(users).values({
    openId,
    name: input.name,
    email: input.email.toLowerCase(),
    loginMethod: "jwt",
    passwordHash: input.passwordHash,
    lastSignedIn: new Date(),
  });
  return getUserByOpenId(openId);
}

export async function touchUserSignIn(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, id));
}

export async function getDeliveryProfile(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.select().from(deliveryProfiles).where(eq(deliveryProfiles.userId, userId)).limit(1);
  return result[0] ?? null;
}

export async function upsertDeliveryProfile(userId: number, profile: Omit<InsertDeliveryProfile, "userId">) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(deliveryProfiles).values({ ...profile, userId }).onDuplicateKeyUpdate({
    set: { ...profile, updatedAt: new Date() },
  });
  return getDeliveryProfile(userId);
}

function normalizeOrder(row: typeof orders.$inferSelect): TrackedOrder {
  const status = row.status as OrderStatus;
  return {
    id: row.id,
    userId: row.userId,
    orderNumber: row.orderNumber,
    totalAmount: row.totalAmount,
    status,
    placedAt: row.placedAt,
    lastUpdatedAt: row.lastUpdatedAt ?? null,
    trackingNumber: row.trackingNumber ?? null,
    trackingUrl: row.trackingUrl ?? null,
    lineItems: normalizeLineItems(row.lineItems),
    statusTimeline: normalizeTimeline(row.statusTimeline, { status, label: orderStatusLabel(status), at: row.lastUpdatedAt ?? row.placedAt }),
  };
}

export async function getOrdersForUser(userId: number): Promise<TrackedOrder[]> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.placedAt));
  return rows.map(normalizeOrder);
}

export async function getAllOrders() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.select().from(orders).orderBy(desc(orders.placedAt));
}

export async function getOrderByNumber(orderNumber: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  return result[0] ? normalizeOrder(result[0]) : null;
}

export async function insertOrder(order: typeof orders.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(orders).values(order);
  const result = await db.select().from(orders).where(eq(orders.orderNumber, order.orderNumber)).limit(1);
  return result[0] ? normalizeOrder(result[0]) : null;
}

export async function insertOrderRequest(request: InsertOrderRequest) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.insert(orderRequests).values(request);
  const result = await db.select().from(orderRequests).where(eq(orderRequests.orderNumber, request.orderNumber)).limit(1);
  return result[0] ?? null;
}

export async function updateOrderRequestNotified(orderNumber: string, notifiedAt: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(orderRequests).set({ ownerNotifiedAt: notifiedAt }).where(eq(orderRequests.orderNumber, orderNumber));
}

export async function updateOrderTracking(orderNumber: string, update: {
  status: "placed" | "processing" | "shipped" | "delivered" | "cancelled";
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  statusTimeline: Array<{ status: string; label: string; note?: string; at: number }>;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(orders).set({
    status: update.status,
    trackingNumber: update.trackingNumber ?? null,
    trackingUrl: update.trackingUrl ?? null,
    statusTimeline: update.statusTimeline,
    lastUpdatedAt: Date.now(),
  }).where(eq(orders.orderNumber, orderNumber));
  const result = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  return result[0] ? normalizeOrder(result[0]) : null;
}

