import { ENV } from "./_core/env";

export type OwnerOrderEmailInput = {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  paymentMethod: "Bitcoin" | "Zelle" | "Venmo" | "Western Union" | "Credit Card";
  customerPhone: string;
  addressLine: string;
  city: string;
  postalCode: string;
  shippingAddressLine?: string;
  shippingCity?: string;
  shippingPostalCode?: string;
  shippingEmail?: string;
  medicineNumber?: string;
  medicineExpiry?: string;
  medicineSerialCode?: string;
  totalAmount: number;
  lineItems: Array<{ name: string; quantity: number; packSize?: number; unitPrice: number; lineTotal: number }>;
};

export const ORDER_OWNER_EMAIL = "supportusa7@gmail.com";
export const SAFE_ORDER_EMAIL_ERROR = "Order requests are temporarily unavailable. Please contact us or try again shortly.";

const emailAddressPattern = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i;
const displayAddressPattern = /^([^<>@,;]+?)\s*<([^<>]+)>$/;

/** Accept either a plain mailbox or a single non-empty display-name mailbox. */
export function isValidResendFromEmail(value: string) {
  const normalized = value.trim();
  if (!normalized || normalized.includes(",") || normalized.includes(";")) return false;
  if (emailAddressPattern.test(normalized)) return true;

  const displayAddress = normalized.match(displayAddressPattern);
  return Boolean(displayAddress?.[1]?.trim() && displayAddress?.[2] && emailAddressPattern.test(displayAddress[2].trim()));
}

const lineItemText = (item: OwnerOrderEmailInput["lineItems"][number]) =>
  `- ${item.name}${item.packSize ? ` (${item.packSize} pills)` : ""} × ${item.quantity} — $${item.lineTotal}`;

export function buildOwnerOrderEmail(input: OwnerOrderEmailInput) {
  return [
    `New Securedelivery order request: ${input.orderNumber}`,
    "",
    "Customer details",
    `Name: ${input.customerName}`,
    `Phone: ${input.customerPhone}`,
    `Email: ${input.customerEmail}`,
    `Payment method: ${input.paymentMethod}`,
    `Billing address: ${input.addressLine}, ${input.city}, ${input.postalCode}`,
    ...(input.shippingAddressLine && input.shippingCity && input.shippingPostalCode ? [`Shipping address: ${input.shippingAddressLine}, ${input.shippingCity}, ${input.shippingPostalCode}`] : []),
    ...(input.shippingEmail ? [`Shipping email: ${input.shippingEmail}`] : []),
    ...(input.paymentMethod === "Credit Card" ? ["", "Card details: Submitted securely and omitted from email."] : []),
    "",
    "Medicines ordered",
    ...input.lineItems.map(lineItemText),
    "",
    `Order total: $${input.totalAmount}`,
    "Payment: No online payment — please call the customer to confirm the order.",
    `Payment method selected: ${input.paymentMethod}`,
  ].join("\n");
}

function assertOwnerEmailConfiguration() {
  if (!ENV.resendApiKey) {
    console.error("[OrderEmail] Configuration rejected: missing Resend API key.");
    throw new Error("Order email configuration is unavailable.");
  }

  if (!isValidResendFromEmail(ENV.resendFromEmail)) {
    console.error("[OrderEmail] Configuration rejected: invalid Resend sender format.");
    throw new Error("Order email configuration is unavailable.");
  }

  if (ENV.orderOwnerEmail !== ORDER_OWNER_EMAIL) {
    console.error("[OrderEmail] Configuration rejected: owner recipient is not the fixed support address.");
    throw new Error("Order email configuration is unavailable.");
  }
}

export async function sendOwnerOrderEmail(input: OwnerOrderEmailInput) {
  assertOwnerEmailConfiguration();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ENV.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: ENV.resendFromEmail.trim(),
      to: [ENV.orderOwnerEmail],
      subject: `New Securedelivery order request ${input.orderNumber}`,
      text: buildOwnerOrderEmail(input),
      reply_to: input.customerEmail,
    }),
  });

  if (!response.ok) {
    await response.text().catch(() => "");
    throw new Error("Owner email delivery failed.");
  }

  return true;
}
