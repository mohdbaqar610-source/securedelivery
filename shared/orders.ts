export type OrderStatus = "placed" | "processing" | "shipped" | "delivered" | "cancelled";

export type OrderLineItem = {
  productId: string;
  name: string;
  category: string;
  quantity: number;
  packSize?: number;
  unitPrice: number;
  lineTotal: number;
};

export type TrackingEvent = {
  status: OrderStatus;
  label: string;
  note?: string;
  at: number;
};

export type TrackedOrder = {
  id: number;
  userId: number;
  orderNumber: string;
  totalAmount: number;
  status: OrderStatus;
  placedAt: number;
  lastUpdatedAt: number | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  lineItems: OrderLineItem[];
  statusTimeline: TrackingEvent[];
};

const validStatuses: OrderStatus[] = ["placed", "processing", "shipped", "delivered", "cancelled"];
export const orderStatusLabel = (status: OrderStatus) => ({ placed: "Order placed", processing: "Being prepared", shipped: "On the way", delivered: "Delivered", cancelled: "Cancelled" }[status]);
const isStatus = (value: unknown): value is OrderStatus => typeof value === "string" && validStatuses.includes(value as OrderStatus);
const isLineItem = (value: unknown): value is OrderLineItem => {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.productId === "string" && typeof item.name === "string" && typeof item.category === "string" && typeof item.quantity === "number" && (item.packSize === undefined || typeof item.packSize === "number") && typeof item.unitPrice === "number" && typeof item.lineTotal === "number";
};
const isTrackingEvent = (value: unknown): value is TrackingEvent => {
  if (!value || typeof value !== "object") return false;
  const event = value as Record<string, unknown>;
  return isStatus(event.status) && typeof event.label === "string" && typeof event.at === "number";
};

export function normalizeLineItems(value: unknown): OrderLineItem[] {
  return Array.isArray(value) ? value.filter(isLineItem) : [];
}

export function normalizeTimeline(value: unknown, fallback: TrackingEvent): TrackingEvent[] {
  const timeline = Array.isArray(value) ? value.filter(isTrackingEvent) : [];
  return timeline.length ? timeline : [fallback];
}
