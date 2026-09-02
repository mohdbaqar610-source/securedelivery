import { bigint, int, json, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  passwordHash: varchar("passwordHash", { length: 255 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const deliveryProfiles = mysqlTable("delivery_profiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  fullName: varchar("fullName", { length: 160 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  addressLine: text("addressLine").notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  postalCode: varchar("postalCode", { length: 20 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const orders = mysqlTable("orders", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  orderNumber: varchar("orderNumber", { length: 40 }).notNull().unique(),
  totalAmount: int("totalAmount").notNull(),
  status: mysqlEnum("status", ["placed", "processing", "shipped", "delivered", "cancelled"]).default("placed").notNull(),
  placedAt: bigint("placedAt", { mode: "number", unsigned: true }).notNull(),
  lastUpdatedAt: bigint("lastUpdatedAt", { mode: "number", unsigned: true }),
  trackingNumber: varchar("trackingNumber", { length: 120 }),
  trackingUrl: varchar("trackingUrl", { length: 500 }),
  statusTimeline: json("statusTimeline"),
  lineItems: json("lineItems").notNull(),
});

export const orderRequests = mysqlTable("order_requests", {
  id: int("id").autoincrement().primaryKey(),
  orderNumber: varchar("orderNumber", { length: 40 }).notNull().unique(),
  customerName: varchar("customerName", { length: 160 }).notNull(),
  customerEmail: varchar("customerEmail", { length: 320 }).notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["Bitcoin", "Zelle", "Venmo", "Western Union", "Credit Card"]).notNull(),
  customerPhone: varchar("customerPhone", { length: 40 }).notNull(),
  addressLine: text("addressLine").notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  postalCode: varchar("postalCode", { length: 20 }).notNull(),
  shippingAddressLine: text("shippingAddressLine").notNull(),
  shippingCity: varchar("shippingCity", { length: 100 }).notNull(),
  shippingPostalCode: varchar("shippingPostalCode", { length: 20 }).notNull(),
  shippingEmail: varchar("shippingEmail", { length: 320 }).notNull(),
  totalAmount: int("totalAmount").notNull(),
  lineItems: json("lineItems").notNull(),
  status: mysqlEnum("status", ["pending_confirmation", "confirmed", "rejected"]).default("pending_confirmation").notNull(),
  ownerNotifiedAt: bigint("ownerNotifiedAt", { mode: "number", unsigned: true }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type DeliveryProfile = typeof deliveryProfiles.$inferSelect;
export type InsertDeliveryProfile = typeof deliveryProfiles.$inferInsert;
export type Order = typeof orders.$inferSelect;
export type InsertOrder = typeof orders.$inferInsert;
export type OrderRequest = typeof orderRequests.$inferSelect;
export type InsertOrderRequest = typeof orderRequests.$inferInsert;
