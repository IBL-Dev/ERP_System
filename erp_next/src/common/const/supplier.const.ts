import type {
  ContractFilter,
  ContractStatus,
  GrnFilter,
  GrnStatus,
  PaymentNoteDisplayStatus,
  PurchaseOrderDisplayStatus,
  PurchaseOrderFilter,
  RequisitionFilter,
  RequisitionStatus,
  SelectOption,
  SupplierFilter,
  SupplierStatus,
  ToneMeta,
  Warehouse,
} from "../type";

export const FINANCE_TEAM = "Finance";

/** Requisitions above this value need the Supplier department head, not just the requester's department head. */
export const REQUISITION_APPROVAL_LIMIT = 5000;

/** Requester name used when a requisition is raised from the low-stock list. */
export const LOW_STOCK_REQUESTER = "Low-stock alert (system)";

export const CONTRACT_EXPIRY_WARNING_DAYS = 60;

/** Payment terms suggested on a new contract, and used when a supplier has no contract. */
export const DEFAULT_PAYMENT_TERMS_DAYS = 30;

/** Contract documents: only the file name, size and type are kept (frontend demo, nothing is uploaded). */
export const CONTRACT_FILE_ACCEPT = ".pdf,.doc,.docx";
export const CONTRACT_FILE_EXTENSIONS: readonly string[] = ["pdf", "doc", "docx"];
export const CONTRACT_FILE_MAX_BYTES = 5 * 1024 * 1024;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_PATTERN = /^\+?[0-9][0-9\s\-()]{5,19}$/;

/** Warehouses a goods receipt can be booked into. There is no warehouse master data yet, so this fixed list stands in for it. */
export const WAREHOUSES: readonly Warehouse[] = [
  { id: "WH-01", name: "Main warehouse" },
  { id: "WH-02", name: "Overflow warehouse" },
];

const RATING_LABELS = ["Poor", "Fair", "Good", "Very good", "Excellent"] as const;
export const SUPPLIER_RATING_OPTIONS: readonly SelectOption[] = RATING_LABELS.map((label, i) => ({
  value: String(i + 1),
  label: `${i + 1} – ${label}`,
}));

/** An invoice up to this much above the expected value still counts as price-compliant. */
export const PRICE_TOLERANCE_PCT = 0.5;

/** Targets for the performance scorecard, in percent. */
export const PERFORMANCE_TARGETS = { onTimePct: 95, accuracyPct: 98, pricingPct: 95 } as const;

/** A score within this many points below target is "close" (amber); further below is red. */
export const PERFORMANCE_CLOSE_MARGIN = 10;

export const SUPPLIER_STATUS_META: Record<SupplierStatus, ToneMeta> = {
  active: { label: "Active", tone: "success" },
  "on-hold": { label: "On hold", tone: "warning" },
};

export const SUPPLIER_FILTERS: readonly SelectOption<SupplierFilter>[] = [
  { value: "all", label: "All suppliers" },
  { value: "active", label: "Active" },
  { value: "on-hold", label: "On hold" },
];

export const CONTRACT_STATUS_META: Record<ContractStatus, ToneMeta> = {
  active: { label: "Active", tone: "success" },
  expiring: { label: "Expiring soon", tone: "warning" },
  expired: { label: "Expired", tone: "danger" },
};

export const REQUISITION_STATUS_META: Record<RequisitionStatus, ToneMeta> = {
  pending: { label: "Awaiting approval", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  ordered: { label: "Converted to PO", tone: "info" },
};

export const REQUISITION_FILTERS: readonly SelectOption<RequisitionFilter>[] = [
  { value: "all", label: "All requisitions" },
  { value: "pending", label: "Awaiting approval" },
  { value: "approved", label: "Approved" },
  { value: "ordered", label: "Converted to PO" },
  { value: "rejected", label: "Rejected" },
];

export const CONTRACT_FILTERS: readonly SelectOption<ContractFilter>[] = [
  { value: "all", label: "All contracts" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring soon" },
  { value: "expired", label: "Expired" },
];

export const PO_STATUS_META: Record<PurchaseOrderDisplayStatus, ToneMeta> = {
  draft: { label: "Draft", tone: "neutral" },
  "on-the-way": { label: "On the way", tone: "info" },
  arrived: { label: "Arrived, create GRN", tone: "warning" },
  received: { label: "Received, payment pending", tone: "info" },
  closed: { label: "Closed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const PO_FILTERS: readonly SelectOption<PurchaseOrderFilter>[] = [
  { value: "all", label: "All orders" },
  { value: "draft", label: "Draft" },
  { value: "on-the-way", label: "On the way" },
  { value: "arrived", label: "Arrived, create GRN" },
  { value: "received", label: "Received, payment pending" },
  { value: "closed", label: "Closed" },
  { value: "cancelled", label: "Cancelled" },
];

export const GRN_STATUS_META: Record<GrnStatus, ToneMeta> = {
  pending: { label: "Pending confirmation", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  voided: { label: "Voided", tone: "danger" },
};

export const GRN_FILTERS: readonly SelectOption<GrnFilter>[] = [
  { value: "all", label: "All receipts" },
  { value: "pending", label: "Pending confirmation" },
  { value: "confirmed", label: "Confirmed" },
  { value: "voided", label: "Voided" },
];

export const PAYMENT_NOTE_STATUS_META: Record<PaymentNoteDisplayStatus, ToneMeta> = {
  sent: { label: "Sent to Finance", tone: "warning" },
  overdue: { label: "Overdue", tone: "danger" },
  paid: { label: "Paid", tone: "success" },
};
