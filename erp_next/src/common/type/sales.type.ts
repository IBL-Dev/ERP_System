import type { MovementStage } from "./inventory.type";

export type CustomerTier = "standard" | "silver" | "gold";

export type Customer = {
  id: string;
  name: string;
  contact: string;
  email: string;
  phone: string;
  address: string;
  tier: CustomerTier;
  accountManager: string;
  paymentTermsDays: number;
  customerSince: string;
  status: "active" | "inactive";
};

/** Quantity break: from `minQty` units the unit price is `unitPrice`. */
export type PriceBreak = { minQty: number; unitPrice: number };

/** Price snapshot taken when the quote is built. `discountPct` is the customer tier discount. */
export type QuoteLine = { sku: string; qty: number; unitPrice: number; discountPct: number; total?: number };

export type QuoteStatus = "draft" | "sent" | "approved" | "rejected" | "converted";

export type Quote = {
  id: string;
  customerId: string;
  createdOn: string;
  validUntil: string;
  status: QuoteStatus;
  lines: QuoteLine[];
  orderId: string | null;
};

export type SalesOrder = {
  id: string;
  customerId: string;
  quoteId: string | null;
  placedOn: string;
  lines: QuoteLine[];
  status: FulfillmentStage;
  invoiceId: string | null;
};

export type FulfillmentStage = Extract<MovementStage, "open" | "picked" | "packed" | "shipped"> | "cancelled";

export type HandoffNotice = {
  id: string;
  orderId: string;
  team: string;
  message: string;
  at: string; // YYYY-MM-DD
};

export type CommunicationType = "call" | "email" | "meeting" | "note";

export type CommunicationLog = {
  id: string;
  customerId: string;
  type: CommunicationType;
  summary: string;
  by: string;
  at: string; // YYYY-MM-DD
};

export type InvoiceStatus = "requested" | "issued" | "paid";
export type InvoiceDisplayStatus = "requested" | "issued" | "overdue" | "paid";

export type Invoice = {
  id: string;
  orderId: string;
  customerId: string;
  amount: number;
  requestedOn: string;
  issuedOn: string | null;
  dueOn: string | null;
  paidAmount: number;
  /** Each payment received, so the ledger can post them on the right date. */
  payments: { date: string; amount: number }[];
  status: InvoiceStatus;
};

export type SalesState = {
  customers: Customer[];
  quotes: Quote[];
  orders: SalesOrder[];
  handoffs: HandoffNotice[];
  communications: CommunicationLog[];
  invoices: Invoice[];
};

/** One line of a stock check against live inventory. */
export type AvailabilityLine = {
  sku: string;
  qty: number;
  available: number;
  inTransit: number;
  ok: boolean;
  shortBy: number;
};

export type ConvertResult =
  | { ok: true; orderId: string }
  | { ok: false; reason: "status" | "stock"; shortages: AvailabilityLine[] };

// ---- screen filters ----
export type QuoteFilter = QuoteStatus | "all";
export type CustomerTierFilter = CustomerTier | "all";
export type OrderFilter = "all" | "to-ship" | "shipped";
export type InvoiceFilter = InvoiceDisplayStatus | "all";

// ---- provider API ----
export type NewCustomer = {
  name: string;
  contact: string;
  email: string;
  phone: string;
  tier: CustomerTier;
  paymentTermsDays: number;
};

export type NewQuote = {
  customerId: string;
  lines: { sku: string; qty: number }[];
  send: boolean;
};

/** An Inventory product as Sales sees it. `available` excludes stock committed to open orders. */
export type SalesProduct = { id: number; sku: string; name: string; qty: { available: number; inTransit: number } };

export type ItemsBySku = Record<string, SalesProduct>;

export type PriceRuleType = "quantity_price" | "tier_discount" | "discount";

export type PriceRule = {
  id: number;
  ruleName: string;
  ruleType: PriceRuleType;
  productId: number | null;
  customerId: number | null;
  customerTier: CustomerTier | null;
  minimumQuantity: number;
  unitPrice: number | null;
  discountPercentage: number | null;
  discountAmount: number | null;
  startDate: string | null;
  endDate: string | null;
  status: "active" | "inactive";
};

export type NewPriceRule = Partial<Omit<PriceRule, "id">> & { ruleName: string; ruleType: PriceRuleType };

/** Writes resolve to null / false when the server refuses them; `error` then says why. */
export type SalesContextValue = SalesState & {
  loading: boolean;
  error: string | null;
  /** Reloads everything, to pick up changes made in other departments. */
  refresh: () => Promise<void>;
  products: SalesProduct[];
  itemsBySku: ItemsBySku;
  priceRules: PriceRule[];
  customersById: Record<string, Customer>;
  quotesById: Record<string, Quote>;
  ordersById: Record<string, SalesOrder>;
  addCustomer: (input: NewCustomer) => Promise<string | null>;
  logCommunication: (customerId: string, type: CommunicationType, summary: string) => Promise<boolean>;
  previewQuote: (customerId: string, lines: { sku: string; qty: number }[]) => Promise<QuoteLine[]>;
  createQuote: (input: NewQuote) => Promise<string | null>;
  createOrder: (input: { customerId: string; lines: { sku: string; qty: number }[]; deliveryDate: string }) => Promise<boolean>;
  sendQuote: (id: string) => Promise<boolean>;
  decideQuote: (id: string, decision: "approved" | "rejected") => Promise<boolean>;
  /** The server checks stock, creates the order and keeps the quotation. */
  convertQuote: (id: string) => Promise<boolean>;
  /** Moves an order on; shipping takes the stock out of Inventory. */
  setOrderStatus: (orderId: string, status: FulfillmentStage) => Promise<boolean>;
  signalFinance: (orderId: string) => Promise<boolean>;
  issueInvoice: (id: string) => Promise<boolean>;
  recordPayment: (id: string, amount: number) => Promise<boolean>;
  addPriceRule: (rule: NewPriceRule) => Promise<boolean>;
  setPriceRuleStatus: (id: number, status: PriceRule["status"]) => Promise<boolean>;
  removePriceRule: (id: number) => Promise<boolean>;
};
