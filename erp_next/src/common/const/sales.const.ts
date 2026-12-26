import type {
  CommunicationType,
  CustomerTier,
  CustomerTierFilter,
  FulfillmentStage,
  InvoiceDisplayStatus,
  InvoiceFilter,
  OrderFilter,
  QuoteFilter,
  QuoteStatus,
  SelectOption,
  ToneMeta,
} from "../type";

/** Where Sales hands orders off to. */
export const FULFILLMENT_TEAM = "Inventory";

export const QUOTE_VALIDITY_DAYS = 30;

export const TIER_LABEL: Record<CustomerTier, string> = { standard: "Standard", silver: "Silver", gold: "Gold" };

const TIERS = Object.keys(TIER_LABEL) as CustomerTier[];

export const TIER_OPTIONS: readonly SelectOption<CustomerTier>[] = TIERS.map((value) => ({ value, label: TIER_LABEL[value] }));

export const TIER_FILTERS: readonly SelectOption<CustomerTierFilter>[] = [
  { value: "all", label: "All tiers" },
  ...TIERS.map((value) => ({ value, label: TIER_LABEL[value] })),
];

// ---------- quotes ----------
export const QUOTE_STATUS_META: Record<QuoteStatus, ToneMeta> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent to customer", tone: "info" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  converted: { label: "Converted to order", tone: "success" },
};

export const QUOTE_FILTERS: readonly SelectOption<QuoteFilter>[] = [
  { value: "all", label: "All quotes" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent to customer" },
  { value: "approved", label: "Approved" },
  { value: "converted", label: "Converted to order" },
  { value: "rejected", label: "Rejected" },
];

// ---------- orders and fulfillment ----------
export const FULFILLMENT_STAGES: readonly FulfillmentStage[] = ["open", "picked", "packed", "shipped"];

export const FULFILLMENT_META: Record<FulfillmentStage, ToneMeta> = {
  open: { label: "Waiting to be picked", tone: "warning" },
  picked: { label: "Picked", tone: "info" },
  packed: { label: "Packed", tone: "info" },
  shipped: { label: "Shipped", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const ORDER_FILTERS: readonly SelectOption<OrderFilter>[] = [
  { value: "all", label: "All orders" },
  { value: "to-ship", label: "Still to ship" },
  { value: "shipped", label: "Shipped" },
];

// ---------- CRM ----------
export const COMMUNICATION_LABEL: Record<CommunicationType, string> = {
  call: "Call",
  email: "Email",
  meeting: "Meeting",
  note: "Note",
};

export const COMMUNICATION_OPTIONS: readonly SelectOption<CommunicationType>[] = (
  Object.keys(COMMUNICATION_LABEL) as CommunicationType[]
).map((value) => ({ value, label: COMMUNICATION_LABEL[value] }));

// ---------- billing ----------
export const INVOICE_STATUS_META: Record<InvoiceDisplayStatus, ToneMeta> = {
  requested: { label: "Sent to Finance", tone: "warning" },
  issued: { label: "Issued", tone: "info" },
  overdue: { label: "Overdue", tone: "danger" },
  paid: { label: "Paid", tone: "success" },
};

export const INVOICE_FILTERS: readonly SelectOption<InvoiceFilter>[] = [
  { value: "all", label: "All invoices" },
  { value: "requested", label: "Sent to Finance" },
  { value: "issued", label: "Issued" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];
