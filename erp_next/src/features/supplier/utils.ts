import {
  CONTRACT_EXPIRY_WARNING_DAYS,
  CONTRACT_FILE_EXTENSIONS,
  CONTRACT_FILE_MAX_BYTES,
  PERFORMANCE_CLOSE_MARGIN,
  PRICE_TOLERANCE_PCT,
} from "@/common/const";
import type {
  ContractInput,
  ContractStatus,
  DeliveryRecord,
  GoodsReceipt,
  Movement,
  PaymentNote,
  PaymentNoteDisplayStatus,
  PurchaseOrder,
  PurchaseOrderDisplayStatus,
  Requisition,
  ReorderSuggestion,
  StockItem,
  Supplier,
  SupplierContract,
  SupplierMetrics,
  SupplierOffer,
  SupplierPerformance,
  SupplierState,
  Tone,
} from "@/common/type";
import { stockLevel } from "@/features/inventory/utils";
import { daysBetween } from "@/lib/date";
import { TODAY } from "./today";

export { nextNumber } from "@/lib/ids";

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------- contracts and offers ----------
export function contractStatus(contract: SupplierContract): ContractStatus {
  if (contract.end < TODAY) return "expired";
  return daysBetween(TODAY, contract.end) <= CONTRACT_EXPIRY_WARNING_DAYS ? "expiring" : "active";
}

/** Prices a supplier can be ordered from: active supplier, contract not expired. */
export function offersFor(sku: string, suppliers: Supplier[], contracts: SupplierContract[]): SupplierOffer[] {
  return suppliers
    .filter((s) => s.status === "active")
    .flatMap((supplier) => {
      const price = contracts
        .filter((c) => c.supplierId === supplier.id && contractStatus(c) !== "expired")
        .map((c) => c.prices[sku])
        .find((p) => p !== undefined);
      return price === undefined ? [] : [{ supplier, price }];
    })
    .sort((a, b) => a.price - b.price);
}

/** Contract that applies to a supplier: one running today if there is one, otherwise the one ending last. */
export const currentContract = (supplierId: string, contracts: SupplierContract[]) => {
  const own = contracts.filter((c) => c.supplierId === supplierId).sort((a, b) => b.end.localeCompare(a.end));
  return own.find((c) => c.start <= TODAY && c.end >= TODAY) ?? own[0];
};

/** Why a supplier cannot be ordered from today, or null when it can. The backend applies the same rules. */
export function orderBlocker(supplier: Supplier, contracts: SupplierContract[]): string | null {
  if (supplier.status !== "active") return "on hold";
  const contract = currentContract(supplier.id, contracts);
  if (!contract) return "no contract";
  if (contract.end < TODAY) return "contract expired";
  if (contract.start > TODAY) return "contract not started";
  return Object.keys(contract.prices).length === 0 ? "no agreed prices" : null;
}

// ---------- requisitions and orders ----------
export const requisitionValue = (r: Requisition) => round2(r.qty * r.unitPrice);
export const poTotal = (po: PurchaseOrder) => round2(po.lines.reduce((t, l) => t + l.qty * l.unitPrice, 0));
export const poUnits = (po: PurchaseOrder) => po.lines.reduce((t, l) => t + l.qty, 0);

/** On the way until every goods-receipt document in Inventory has been received. */
export function arrivalOf(po: PurchaseOrder, movements: Movement[]): "on-the-way" | "arrived" {
  const docs = po.movementIds.map((id) => movements.find((m) => m.id === id)).filter((m): m is Movement => Boolean(m));
  return docs.length > 0 && docs.every((m) => m.stage === "received") ? "arrived" : "on-the-way";
}

export function poDisplayStatus(po: PurchaseOrder, movements: Movement[]): PurchaseOrderDisplayStatus {
  return po.status === "issued" ? arrivalOf(po, movements) : po.status;
}

export const isLate = (po: PurchaseOrder, movements: Movement[]) =>
  poDisplayStatus(po, movements) === "on-the-way" && po.expectedOn < TODAY;

export function noteDisplayStatus(note: PaymentNote): PaymentNoteDisplayStatus {
  if (note.status === "paid") return "paid";
  return note.dueOn < TODAY ? "overdue" : "sent";
}

// ---------- shared checks ----------
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const contactName = (s: Pick<Supplier, "firstName" | "lastName">) => `${s.firstName} ${s.lastName}`.trim();

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Round trip so impossible dates such as 2026-02-30 are rejected, not rolled over.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** True when two date ranges (inclusive) share at least one day. */
export const rangesOverlap = (aStart: string, aEnd: string, bStart: string, bEnd: string) => aStart <= bEnd && bStart <= aEnd;

export const formatFileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

// ---------- supplier delete protection ----------
/** Why a supplier cannot be deleted, or null when nothing depends on it. */
export function supplierDeleteBlocker(state: SupplierState, supplierId: string): string | null {
  const parts = [
    [state.contracts.filter((c) => c.supplierId === supplierId).length, "contract"],
    [state.orders.filter((o) => o.supplierId === supplierId).length, "purchase order"],
    [state.receipts.filter((r) => r.supplierId === supplierId).length, "goods receipt"],
    [state.performance.filter((p) => p.supplierId === supplierId).length, "performance record"],
    [state.requisitions.filter((r) => r.supplierId === supplierId).length, "requisition"],
  ] as const;
  const used = parts.filter(([n]) => n > 0).map(([n, word]) => plural(n, word));
  return used.length === 0 ? null : `This supplier cannot be deleted because it has ${used.join(", ")}. Set it to "On hold" instead.`;
}

// ---------- contracts ----------
/** Purchase orders (not cancelled) placed with the supplier during the contract period. */
export const ordersUnderContract = (contract: SupplierContract, orders: PurchaseOrder[]) =>
  orders.filter((o) => o.supplierId === contract.supplierId && o.status !== "cancelled" && o.createdOn >= contract.start && o.createdOn <= contract.end);

export function contractDeleteBlocker(state: SupplierState, contract: SupplierContract): string | null {
  const used = ordersUnderContract(contract, state.orders).length;
  return used === 0 ? null : `This contract cannot be deleted because ${plural(used, "purchase order")} were placed under it.`;
}

/** Checks a contract before it is saved. `selfId` is the contract being edited, if any. */
export function validateContract(input: ContractInput, contracts: SupplierContract[], suppliers: Supplier[], selfId?: string): string | null {
  if (!suppliers.some((s) => s.id === input.supplierId)) return "Choose a supplier.";
  const number = input.contractNumber.trim();
  if (!number) return "Enter a contract number.";
  if (contracts.some((c) => c.id !== selfId && c.contractNumber.toLowerCase() === number.toLowerCase())) {
    return `Contract number ${number} is already used.`;
  }
  if (!isIsoDate(input.start) || !isIsoDate(input.end)) return "Enter a start date and an end date.";
  if (input.end <= input.start) return "The end date must be after the start date.";
  if (!Number.isInteger(input.paymentTermsDays) || input.paymentTermsDays < 0 || input.paymentTermsDays > 365) {
    return "Payment terms must be a whole number of days from 0 to 365.";
  }
  if (input.file) {
    const extension = input.file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!CONTRACT_FILE_EXTENSIONS.includes(extension)) return "The contract file must be a PDF or Word document.";
    if (input.file.size > CONTRACT_FILE_MAX_BYTES) return "The contract file must be 5 MB or smaller.";
  }
  const clash = contracts.find(
    (c) => c.id !== selfId && c.supplierId === input.supplierId && rangesOverlap(c.start, c.end, input.start, input.end),
  );
  return clash ? `This supplier already has contract ${clash.contractNumber} covering part of this period.` : null;
}

// ---------- purchase orders ----------
export const grnsForOrder = (poId: string, receipts: GoodsReceipt[]) => receipts.filter((r) => r.poId === poId);
/** The pending or confirmed receipt of an order, if there is one. */
export const activeGrn = (poId: string, receipts: GoodsReceipt[]) =>
  receipts.find((r) => r.poId === poId && r.status !== "voided");

/** Dates on a purchase order: both valid, and delivery not before the order date. */
export function validateOrderDates(orderDate: string, expectedOn: string, forNewOrder = false): string | null {
  if (!isIsoDate(orderDate)) return "Enter the order date.";
  if (forNewOrder && orderDate > TODAY) return "The order date cannot be in the future.";
  if (!isIsoDate(expectedOn)) return "Enter the expected delivery date.";
  if (expectedOn < orderDate) return "The expected delivery date cannot be before the order date.";
  return null;
}

// ---------- goods receipts ----------
/** Issued orders whose goods are in the warehouse and that have no pending or confirmed receipt yet. */
export const ordersAwaitingGrn = (orders: PurchaseOrder[], movements: Movement[], receipts: GoodsReceipt[]) =>
  orders.filter((o) => o.status === "issued" && arrivalOf(o, movements) === "arrived" && !activeGrn(o.id, receipts));

// ---------- low stock ----------
export function reorderSuggestions(
  items: StockItem[],
  suppliers: Supplier[],
  contracts: SupplierContract[],
  requisitions: Requisition[],
): ReorderSuggestion[] {
  return items
    .filter((item) => stockLevel(item) !== "ok")
    .map((item) => ({
      item,
      offer: offersFor(item.sku, suppliers, contracts)[0] ?? null,
      suggestedQty: item.reorderQty,
      openRequisition: requisitions.find((r) => r.sku === item.sku && (r.status === "pending" || r.status === "approved")),
    }))
    .sort((a, b) => a.item.qty.available - b.item.qty.available);
}

// ---------- performance ----------
/** Scorecard figures for any group of deliveries (one supplier, or all of them). */
export function deliveryMetrics(own: DeliveryRecord[]): SupplierMetrics {
  if (own.length === 0) return { deliveries: 0, onTimePct: null, avgLeadDays: null, accuracyPct: null, pricingPct: null };

  const onTime = own.filter((d) => d.receivedOn <= d.promisedOn).length;
  const ordered = own.reduce((t, d) => t + d.orderedQty, 0);
  const received = own.reduce((t, d) => t + Math.min(d.receivedQty, d.orderedQty), 0);
  const priceOk = own.filter((d) => d.invoicedValue <= d.expectedValue * (1 + PRICE_TOLERANCE_PCT / 100)).length;

  return {
    deliveries: own.length,
    onTimePct: round1((onTime / own.length) * 100),
    avgLeadDays: round1(own.reduce((t, d) => t + daysBetween(d.orderedOn, d.receivedOn), 0) / own.length),
    accuracyPct: round1((received / ordered) * 100),
    pricingPct: round1((priceOk / own.length) * 100),
  };
}

export const supplierMetrics = (supplierId: string, deliveries: DeliveryRecord[]) =>
  deliveryMetrics(deliveries.filter((d) => d.supplierId === supplierId));

/** Green at or above target, amber within the close margin, red below, neutral when there is no data. */
export function metricTone(value: number | null, target: number): Tone {
  if (value === null) return "neutral";
  if (value >= target) return "success";
  return value >= target - PERFORMANCE_CLOSE_MARGIN ? "warning" : "danger";
}

/**
 * Figures for a stored performance record: deliveries confirmed from the supplier inside the period.
 * Quality acceptance = accepted units / ordered units. Overall score = average of on-time delivery,
 * quality acceptance and pricing compliance. Returns null when there were no deliveries in the period.
 */
export function performanceFor(
  supplierId: string,
  periodStart: string,
  periodEnd: string,
  deliveries: DeliveryRecord[],
): Pick<SupplierPerformance, "qualityAcceptanceRate" | "overallScore"> | null {
  const own = deliveries.filter((d) => d.supplierId === supplierId && d.receivedOn >= periodStart && d.receivedOn <= periodEnd);
  if (own.length === 0) return null;
  const m = deliveryMetrics(own);
  const quality = m.accuracyPct ?? 0;
  return { qualityAcceptanceRate: quality, overallScore: round1(((m.onTimePct ?? 0) + quality + (m.pricingPct ?? 0)) / 3) };
}

export function validatePerformancePeriod(
  supplierId: string,
  periodStart: string,
  periodEnd: string,
  records: SupplierPerformance[],
  selfId?: string,
): string | null {
  if (!isIsoDate(periodStart) || !isIsoDate(periodEnd)) return "Enter the period start and end dates.";
  if (periodEnd < periodStart) return "The period end cannot be before the period start.";
  const clash = records.find((r) => r.id !== selfId && r.supplierId === supplierId && rangesOverlap(r.periodStart, r.periodEnd, periodStart, periodEnd));
  return clash ? `Record ${clash.id} already covers part of this period for this supplier.` : null;
}

/** Value expected for the accepted units at contract prices, and how far an invoice is above (+) or below (-) it, in percent. */
export function invoiceVariance(po: PurchaseOrder, acceptedQty: number, invoiceAmount: number, acceptedByLine?: Record<string, number>): { expected: number; pct: number | null } {
  const ordered = poUnits(po);
  const expected = acceptedByLine
    ? round2(po.lines.reduce((t, l) => t + (acceptedByLine[l.id] ?? 0) * l.unitPrice, 0))
    : ordered > 0
      ? round2((poTotal(po) * acceptedQty) / ordered)
      : 0;
  return { expected, pct: expected > 0 && invoiceAmount > 0 ? ((invoiceAmount - expected) / expected) * 100 : null };
}
