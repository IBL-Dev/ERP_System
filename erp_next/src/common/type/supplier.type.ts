import type { Department } from "./hr.type";
import type { StockItem } from "./inventory.type";
import type { Tone } from "./ui.type";

export type SupplierStatus = "active" | "on-hold";

export type Supplier = {
  /** System-generated, read-only (S-001). */
  id: string;
  firstName: string;
  lastName: string;
  designation: string;
  /** Company name. */
  name: string;
  email: string;
  phone: string;
  address: string;
  category: string;
  /** Agreed delivery time in days. */
  leadTimeDays: number;
  status: SupplierStatus;
  /** 1 (poor) to 5 (excellent). */
  rating: number;
  /** System-generated, read-only (YYYY-MM-DD). */
  createdAt: string;
};

/** Document attached to a contract. Frontend only: just the file details are kept, not the file itself. */
export type ContractFile = { name: string; size: number; type: string };

/** Agreement with a supplier, including the agreed unit price per SKU. */
export type SupplierContract = {
  /** System-generated, read-only (SC-001). */
  id: string;
  supplierId: string;
  contractNumber: string;
  title: string;
  start: string;
  end: string;
  /** Days after receipt that the supplier is paid. */
  paymentTermsDays: number;
  terms: string;
  file: ContractFile | null;
  prices: Record<string, number>;
};

export type ContractStatus = "active" | "expiring" | "expired";

export type RequisitionStatus = "pending" | "approved" | "rejected" | "ordered";

/** Purchase requisition (PR): an internal request to buy something. */
export type Requisition = {
  id: string;
  requestedBy: string;
  /** Employee id of the requester, or null when raised by the low-stock alert. */
  requesterId: string | null;
  department: Department;
  sku: string;
  qty: number;
  supplierId: string;
  unitPrice: number;
  createdOn: string;
  reason: string;
  status: RequisitionStatus;
  decidedBy: string | null;
  poId: string | null;
};

/** One item on a purchase order. `sku` is the Product ID; the product name comes from Inventory. */
export type PoLine = { id: string; sku: string; qty: number; unitPrice: number };

/** draft -> issued -> received (goods receipt confirmed) -> closed (supplier paid). An order can be cancelled before goods arrive. */
export type PurchaseOrderStatus = "draft" | "issued" | "received" | "closed" | "cancelled";

export type PurchaseOrder = {
  /** PO number, system-generated and read-only (PO-4501). */
  id: string;
  supplierId: string;
  /** Order date. */
  createdOn: string;
  expectedOn: string;
  lines: PoLine[];
  requisitionId: string | null;
  /** Inventory goods-receipt documents created for this PO. */
  movementIds: string[];
  status: PurchaseOrderStatus;
  paymentNoteId: string | null;
};

/** What the list shows: an issued order is "on the way" or "arrived" depending on the warehouse. */
export type PurchaseOrderDisplayStatus = "draft" | "on-the-way" | "arrived" | "received" | "closed" | "cancelled";

export type GrnStatus = "pending" | "confirmed" | "voided";

export type Warehouse = { id: string; name: string };

/** Goods receipt note (GRN): the record that goods for a purchase order reached a warehouse. */
export type GoodsReceipt = {
  /** Receipt ID, system-generated (RC-1001). */
  id: string;
  /** GRN number, system-generated (GRN-6001). */
  grnNumber: string;
  poId: string;
  supplierId: string;
  warehouseId: string;
  receivedOn: string;
  /** Employee id of the person who received the goods. */
  receivedById: string;
  status: GrnStatus;
  /** Units accepted after inspection. */
  acceptedQty: number;
  invoiceAmount: number;
  voidReason: string | null;
};

/** A stored scorecard for one supplier over one period. Both figures are worked out from confirmed deliveries. */
export type SupplierPerformance = {
  /** Performance ID, system-generated (SP-001). */
  id: string;
  supplierId: string;
  periodStart: string;
  periodEnd: string;
  /** Accepted units as a percentage of ordered units. */
  qualityAcceptanceRate: number;
  /** Average of on-time delivery, quality acceptance and pricing compliance. */
  overallScore: number;
};

/** What actually happened on a delivery. Performance figures are worked out from these. */
export type DeliveryRecord = {
  id: string;
  poId: string;
  supplierId: string;
  orderedOn: string;
  promisedOn: string;
  receivedOn: string;
  orderedQty: number;
  receivedQty: number;
  expectedValue: number;
  invoicedValue: number;
};

export type PaymentNoteStatus = "sent" | "paid";
export type PaymentNoteDisplayStatus = "sent" | "overdue" | "paid";

/** Note to Finance asking it to pay a supplier. */
export type PaymentNote = {
  id: string;
  poId: string;
  supplierId: string;
  amount: number;
  sentOn: string;
  dueOn: string;
  paidOn: string | null;
  status: PaymentNoteStatus;
};

export type SupplierMetrics = {
  deliveries: number;
  onTimePct: number | null;
  avgLeadDays: number | null;
  accuracyPct: number | null;
  pricingPct: number | null;
};

export type SupplierOffer = { supplier: Supplier; price: number };

export type SupplierState = {
  suppliers: Supplier[];
  contracts: SupplierContract[];
  requisitions: Requisition[];
  orders: PurchaseOrder[];
  receipts: GoodsReceipt[];
  deliveries: DeliveryRecord[];
  paymentNotes: PaymentNote[];
  performance: SupplierPerformance[];
};

export type ReorderSuggestion = {
  item: StockItem;
  offer: SupplierOffer | null;
  suggestedQty: number;
  openRequisition: Requisition | undefined;
};

// ---- screen filters ----
export type SupplierFilter = SupplierStatus | "all";
export type RequisitionFilter = RequisitionStatus | "all";
export type PurchaseOrderFilter = PurchaseOrderDisplayStatus | "all";
export type ContractFilter = ContractStatus | "all";
export type GrnFilter = GrnStatus | "all";

export type MetricTone = Exclude<Tone, "neutral" | "info">;

// ---- provider API ----
/** Result of creating a record: its new id, or why it could not be created. */
export type SaveResult = { ok: true; id: string } | { ok: false; reason: string };

export type SupplierInput = {
  firstName: string;
  lastName: string;
  designation: string;
  name: string;
  email: string;
  phone: string;
  category: string;
  leadTimeDays: number;
  status: SupplierStatus;
  rating: number;
};

export type ContractInput = {
  supplierId: string;
  contractNumber: string;
  title: string;
  start: string;
  end: string;
  paymentTermsDays: number;
  terms: string;
  file: ContractFile | null;
};

export type NewPurchaseOrder = {
  supplierId: string;
  lines: { sku: string; qty: number }[];
  requisitionId?: string;
  /** Defaults to today. */
  orderDate?: string;
  /** Defaults to the order date plus the supplier's delivery time. */
  expectedOn?: string;
  /** Save as a draft instead of issuing straight away. */
  draft?: boolean;
};

export type ReorderResult =
  | { ok: true; id: string }
  | { ok: false; reason: "no-supplier" | "already-requested" };

export type ReceiptInput = {
  poId: string;
  warehouseId: string;
  receivedOn: string;
  receivedById: string;
  acceptedQty: number;
  invoiceAmount: number;
};

export type PerformanceInput = { supplierId: string; periodStart: string; periodEnd: string };

export type SupplierAction =
  | { type: "addSupplier"; supplier: Supplier }
  | { type: "updateSupplier"; supplier: Supplier }
  | { type: "deleteSupplier"; id: string }
  | { type: "setSupplierStatus"; id: string; status: SupplierStatus }
  | { type: "addContract"; contract: SupplierContract }
  | { type: "updateContract"; contract: SupplierContract }
  | { type: "deleteContract"; id: string }
  | { type: "setContractPrice"; contractId: string; sku: string; price: number }
  | { type: "renewContract"; contractId: string; end: string }
  | { type: "createRequisition"; requisition: Requisition }
  | { type: "decideRequisition"; id: string; decision: "approved" | "rejected"; byId: string }
  | { type: "createOrder"; order: PurchaseOrder }
  | { type: "replaceOrder"; order: PurchaseOrder }
  | { type: "issueOrder"; id: string; movementIds: string[]; lines: PoLine[] }
  | { type: "cancelOrder"; id: string }
  | { type: "createReceipt"; receipt: GoodsReceipt }
  | { type: "updateReceipt"; receipt: GoodsReceipt }
  | { type: "voidReceipt"; id: string; reason: string }
  | { type: "confirmReceipt"; id: string; delivery: DeliveryRecord; note: PaymentNote }
  | { type: "markNotePaid"; id: string; paidOn: string }
  | { type: "addPerformance"; record: SupplierPerformance }
  | { type: "updatePerformance"; record: SupplierPerformance }
  | { type: "deletePerformance"; id: string };

/** Methods that return `string | null` give the reason it failed, or null when it worked. */
export type SupplierContextValue = SupplierState & {
  suppliersById: Record<string, Supplier>;
  ordersById: Record<string, PurchaseOrder>;
  receiptsById: Record<string, GoodsReceipt>;
  /** The signed-in user's employee id (for approvals and "received by"). */
  meId: string;

  addSupplier: (input: SupplierInput) => string;
  updateSupplier: (id: string, input: SupplierInput) => string | null;
  /** Refuses when the supplier has contracts, orders, receipts, performance records or requisitions. */
  deleteSupplier: (id: string) => string | null;
  setSupplierStatus: (id: string, status: SupplierStatus) => void;

  createContract: (input: ContractInput) => SaveResult;
  updateContract: (id: string, input: ContractInput) => string | null;
  /** Refuses when purchase orders were placed under the contract. */
  deleteContract: (id: string) => string | null;
  setContractPrice: (contractId: string, sku: string, price: number) => void;
  renewContract: (contractId: string) => string | null;

  /** Raises a requisition for a low-stock item, using the cheapest active contract price. */
  requestReorder: (sku: string) => ReorderResult;
  decideRequisition: (id: string, decision: "approved" | "rejected") => void;

  /** Creates a purchase order at contract prices: issued (tells Inventory to expect the goods) or, with `draft`, saved for later. */
  createOrder: (input: NewPurchaseOrder) => SaveResult;
  /** Draft orders only. */
  updateOrderDetails: (id: string, input: { orderDate: string; expectedOn: string }) => string | null;
  addOrderLine: (poId: string, sku: string, qty: number) => string | null;
  updateOrderLine: (poId: string, lineId: string, qty: number) => string | null;
  removeOrderLine: (poId: string, lineId: string) => string | null;
  issueOrder: (id: string) => string | null;
  /** Draft, or issued and not yet arrived. Never deletes: the order stays on record as cancelled. */
  cancelOrder: (id: string) => string | null;

  /** Records goods that arrived in a warehouse. Starts as "pending". */
  createReceipt: (input: ReceiptInput) => SaveResult;
  /** Pending receipts only. The purchase order cannot be changed. */
  updateReceipt: (id: string, input: ReceiptInput) => string | null;
  /** Confirms a pending receipt: records the delivery and sends a payment note to Finance. */
  confirmReceipt: (id: string) => string | null;
  /** Pending receipts only. A confirmed receipt has already gone to Finance. */
  voidReceipt: (id: string, reason: string) => string | null;
  /** Finance pays the supplier for a payment note. */
  markNotePaid: (id: string) => void;

  createPerformance: (input: PerformanceInput) => SaveResult;
  updatePerformance: (id: string, input: PerformanceInput) => string | null;
  deletePerformance: (id: string) => string | null;
};
