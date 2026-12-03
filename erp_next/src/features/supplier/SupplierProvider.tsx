"use client";

import { createContext, useContext, useMemo, useReducer, type ReactNode } from "react";
import { DEFAULT_PAYMENT_TERMS_DAYS, DEMO_TODAY, LOW_STOCK_REQUESTER, WAREHOUSES } from "@/common/const";
import { INITIAL_STATE } from "@/common/const/mock/supplier.mock";
import type {
  ContractInput,
  GoodsReceipt,
  PoLine,
  PurchaseOrder,
  ReceiptInput,
  ReorderResult,
  Requisition,
  SaveResult,
  Supplier,
  SupplierContextValue,
  SupplierContract,
} from "@/common/type";
import { useHr } from "@/features/hr/HrProvider";
import { useInventory } from "@/features/inventory/InventoryProvider";
import { useSession } from "@/features/session/SessionProvider";
import { addDays } from "@/lib/date";
import { supplierReducer } from "./reducer";
import {
  activeGrn,
  arrivalOf,
  contractDeleteBlocker,
  contractStatus,
  currentContract,
  isIsoDate,
  nextNumber,
  offersFor,
  performanceFor,
  poTotal,
  poUnits,
  round2,
  supplierDeleteBlocker,
  validateContract,
  validateOrderDates,
  validatePerformancePeriod,
} from "./utils";

const SupplierContext = createContext<SupplierContextValue | null>(null);

const pad3 = (n: number) => String(n).padStart(3, "0");
const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

/**
 * Holds Supplier state for every /supplier screen. It reads stock from the Inventory provider and tells
 * Inventory to expect goods when a purchase order is issued (and to drop them when it is cancelled); it sees
 * the goods arrive when Inventory receives them. Swap the reducer for API calls later.
 */
export function SupplierProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(supplierReducer, INITIAL_STATE);
  const inventory = useInventory();
  const { employeesById } = useHr();
  const meId = useSession().employeeId;

  const value = useMemo<SupplierContextValue>(() => {
    const suppliersById: Record<string, Supplier> = Object.fromEntries(state.suppliers.map((s) => [s.id, s]));
    const ordersById: Record<string, PurchaseOrder> = Object.fromEntries(state.orders.map((o) => [o.id, o]));
    const receiptsById: Record<string, GoodsReceipt> = Object.fromEntries(state.receipts.map((r) => [r.id, r]));

    /** The contract an order can be priced from, or why there is none. */
    const orderableContract = (supplierId: string): { ok: true; supplier: Supplier; contract: SupplierContract } | { ok: false; error: string } => {
      const supplier = suppliersById[supplierId];
      if (!supplier) return { ok: false, error: "Choose a supplier." };
      if (supplier.status !== "active") return { ok: false, error: "This supplier is on hold." };
      const contract = currentContract(supplierId, state.contracts);
      if (!contract || contractStatus(contract) === "expired") return { ok: false, error: "This supplier has no valid contract." };
      return { ok: true, supplier, contract };
    };

    const draftOrder = (poId: string): PurchaseOrder | string => {
      const po = ordersById[poId];
      if (!po) return "Purchase order not found.";
      return po.status === "draft" ? po : "Only draft orders can be changed.";
    };

    const newLineIds = (count: number) => {
      const start = nextNumber(state.orders.flatMap((o) => o.lines.map((l) => l.id)), 7000);
      return Array.from({ length: count }, (_, i) => `OI-${start + i}`);
    };

    const createOrder: SupplierContextValue["createOrder"] = ({ supplierId, lines, requisitionId, orderDate, expectedOn, draft }) => {
      const ctx = orderableContract(supplierId);
      if (!ctx.ok) return fail(ctx.error);
      if (lines.length === 0) return fail("Add at least one item.");

      // One line per product: the same product twice is added together.
      const merged = new Map<string, number>();
      for (const l of lines) merged.set(l.sku, (merged.get(l.sku) ?? 0) + l.qty);
      for (const [sku, qty] of merged) {
        if (ctx.contract.prices[sku] === undefined) return fail(`${sku} is not on the supplier's contract.`);
        if (!Number.isInteger(qty) || qty < 1) return fail("Quantities must be whole numbers of 1 or more.");
      }

      const date = orderDate ?? DEMO_TODAY;
      const delivery = expectedOn ?? addDays(date, ctx.supplier.leadTimeDays);
      const dateError = validateOrderDates(date, delivery, true);
      if (dateError) return fail(dateError);

      const ids = newLineIds(merged.size);
      const poLines: PoLine[] = [...merged].map(([sku, qty], i) => ({ id: ids[i], sku, qty, unitPrice: ctx.contract.prices[sku] }));
      const id = `PO-${nextNumber(state.orders.map((o) => o.id), 4500)}`;
      const movementIds = draft ? [] : inventory.expectGoods(id, poLines);
      dispatch({
        type: "createOrder",
        order: {
          id,
          supplierId,
          createdOn: date,
          expectedOn: delivery,
          lines: poLines,
          requisitionId: requisitionId ?? null,
          movementIds,
          status: draft ? "draft" : "issued",
          paymentNoteId: null,
        },
      });
      return { ok: true, id };
    };

    /** Checks a goods receipt before it is saved. Returns the order, or the reason it cannot be saved. */
    const checkReceipt = (input: ReceiptInput, selfId?: string): PurchaseOrder | string => {
      const po = ordersById[input.poId];
      if (!po) return "Choose a purchase order.";
      if (po.status !== "issued" || arrivalOf(po, inventory.movements) !== "arrived") return "The goods for this order have not arrived in the warehouse.";
      const existing = activeGrn(po.id, state.receipts);
      if (existing && existing.id !== selfId) return `${existing.grnNumber} already exists for this order.`;
      if (!WAREHOUSES.some((w) => w.id === input.warehouseId)) return "Choose a warehouse.";
      if (!employeesById[input.receivedById]) return "Choose who received the goods.";
      if (!isIsoDate(input.receivedOn)) return "Enter the received date.";
      if (input.receivedOn > DEMO_TODAY) return "The received date cannot be in the future.";
      if (input.receivedOn < po.createdOn) return "The goods cannot be received before the order date.";
      if (!Number.isInteger(input.acceptedQty) || input.acceptedQty < 0 || input.acceptedQty > poUnits(po)) {
        return `Accepted units must be a whole number from 0 to ${poUnits(po)}.`;
      }
      if (!Number.isFinite(input.invoiceAmount) || input.invoiceAmount <= 0) return "Enter the invoice amount.";
      return po;
    };

    const contractFrom = (input: ContractInput): ContractInput => ({
      ...input,
      contractNumber: input.contractNumber.trim(),
      title: input.title.trim() || "Supply agreement",
      terms: input.terms.trim(),
    });

    return {
      ...state,
      suppliersById,
      ordersById,
      receiptsById,
      meId,

      // ---------- suppliers ----------
      addSupplier: (input) => {
        const id = `S-${pad3(nextNumber(state.suppliers.map((s) => s.id), 0))}`;
        dispatch({
          type: "addSupplier",
          supplier: {
            ...input,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            designation: input.designation.trim(),
            name: input.name.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            category: input.category.trim() || "General",
            id,
            address: "-",
            createdAt: DEMO_TODAY,
          },
        });
        return id;
      },

      updateSupplier: (id, input) => {
        const existing = suppliersById[id];
        if (!existing) return "Supplier not found.";
        dispatch({
          type: "updateSupplier",
          supplier: {
            ...existing,
            ...input,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            designation: input.designation.trim(),
            name: input.name.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            category: input.category.trim() || "General",
          },
        });
        return null;
      },

      deleteSupplier: (id) => {
        if (!suppliersById[id]) return "Supplier not found.";
        const blocker = supplierDeleteBlocker(state, id);
        if (blocker) return blocker;
        dispatch({ type: "deleteSupplier", id });
        return null;
      },

      setSupplierStatus: (id, status) => dispatch({ type: "setSupplierStatus", id, status }),

      // ---------- contracts ----------
      createContract: (raw) => {
        const input = contractFrom(raw);
        const error = validateContract(input, state.contracts, state.suppliers);
        if (error) return fail(error);
        const id = `SC-${pad3(nextNumber(state.contracts.map((c) => c.id), 0))}`;
        dispatch({ type: "addContract", contract: { ...input, id, prices: {} } });
        return { ok: true, id } satisfies SaveResult;
      },

      updateContract: (id, raw) => {
        const existing = state.contracts.find((c) => c.id === id);
        if (!existing) return "Contract not found.";
        // The supplier cannot change: prices and purchase orders belong to it.
        const input = contractFrom({ ...raw, supplierId: existing.supplierId });
        const error = validateContract(input, state.contracts, state.suppliers, id);
        if (error) return error;
        dispatch({ type: "updateContract", contract: { ...existing, ...input } });
        return null;
      },

      deleteContract: (id) => {
        const existing = state.contracts.find((c) => c.id === id);
        if (!existing) return "Contract not found.";
        const blocker = contractDeleteBlocker(state, existing);
        if (blocker) return blocker;
        dispatch({ type: "deleteContract", id });
        return null;
      },

      setContractPrice: (contractId, sku, price) => dispatch({ type: "setContractPrice", contractId, sku, price }),

      renewContract: (contractId) => {
        const contract = state.contracts.find((c) => c.id === contractId);
        if (!contract) return "Contract not found.";
        // Extend by a year from the later of today and the current end date.
        const from = contract.end > DEMO_TODAY ? contract.end : DEMO_TODAY;
        const end = addDays(from, 365);
        const error = validateContract({ ...contract, end }, state.contracts, state.suppliers, contractId);
        if (error) return error;
        dispatch({ type: "renewContract", contractId, end });
        return null;
      },

      // ---------- requisitions ----------
      requestReorder: (sku): ReorderResult => {
        const item = inventory.itemsBySku[sku];
        const open = state.requisitions.some((r) => r.sku === sku && (r.status === "pending" || r.status === "approved"));
        if (open) return { ok: false, reason: "already-requested" };
        const offer = offersFor(sku, state.suppliers, state.contracts)[0];
        if (!item || !offer) return { ok: false, reason: "no-supplier" };

        const requisition: Requisition = {
          id: `PR-${nextNumber(state.requisitions.map((r) => r.id), 1000)}`,
          requestedBy: LOW_STOCK_REQUESTER,
          requesterId: null,
          department: "inventory",
          sku,
          qty: item.reorderQty,
          supplierId: offer.supplier.id,
          unitPrice: offer.price,
          createdOn: DEMO_TODAY,
          reason: "Stock at or below safety level",
          status: "pending",
          decidedBy: null,
          poId: null,
        };
        dispatch({ type: "createRequisition", requisition });
        return { ok: true, id: requisition.id };
      },

      decideRequisition: (id, decision) => dispatch({ type: "decideRequisition", id, decision, byId: meId }),

      // ---------- purchase orders ----------
      createOrder,

      updateOrderDetails: (id, { orderDate, expectedOn }) => {
        const po = draftOrder(id);
        if (typeof po === "string") return po;
        const error = validateOrderDates(orderDate, expectedOn, true);
        if (error) return error;
        dispatch({ type: "replaceOrder", order: { ...po, createdOn: orderDate, expectedOn } });
        return null;
      },

      addOrderLine: (poId, sku, qty) => {
        const po = draftOrder(poId);
        if (typeof po === "string") return po;
        const ctx = orderableContract(po.supplierId);
        if (!ctx.ok) return ctx.error;
        const price = ctx.contract.prices[sku];
        if (price === undefined) return `${sku} is not on the supplier's contract.`;
        if (!Number.isInteger(qty) || qty < 1) return "Enter a whole quantity of 1 or more.";
        const lines = po.lines.some((l) => l.sku === sku)
          ? po.lines.map((l) => (l.sku === sku ? { ...l, qty: l.qty + qty, unitPrice: price } : l))
          : [...po.lines, { id: newLineIds(1)[0], sku, qty, unitPrice: price }];
        dispatch({ type: "replaceOrder", order: { ...po, lines } });
        return null;
      },

      updateOrderLine: (poId, lineId, qty) => {
        const po = draftOrder(poId);
        if (typeof po === "string") return po;
        if (!Number.isInteger(qty) || qty < 1) return "Enter a whole quantity of 1 or more.";
        dispatch({ type: "replaceOrder", order: { ...po, lines: po.lines.map((l) => (l.id === lineId ? { ...l, qty } : l)) } });
        return null;
      },

      removeOrderLine: (poId, lineId) => {
        const po = draftOrder(poId);
        if (typeof po === "string") return po;
        dispatch({ type: "replaceOrder", order: { ...po, lines: po.lines.filter((l) => l.id !== lineId) } });
        return null;
      },

      issueOrder: (id) => {
        const po = draftOrder(id);
        if (typeof po === "string") return po;
        if (po.lines.length === 0) return "Add at least one item before issuing the order.";
        const ctx = orderableContract(po.supplierId);
        if (!ctx.ok) return ctx.error;
        // Prices are taken from the contract again at the moment the order is issued.
        const lines = po.lines.map((l) => ({ ...l, unitPrice: ctx.contract.prices[l.sku] }));
        if (lines.some((l) => l.unitPrice === undefined)) return "An item on this order is no longer on the supplier's contract.";
        const dateError = validateOrderDates(po.createdOn, po.expectedOn);
        if (dateError) return dateError;
        const movementIds = inventory.expectGoods(id, lines);
        dispatch({ type: "issueOrder", id, movementIds, lines });
        return null;
      },

      cancelOrder: (id) => {
        const po = ordersById[id];
        if (!po) return "Purchase order not found.";
        if (po.status === "draft") {
          dispatch({ type: "cancelOrder", id });
          return null;
        }
        if (po.status !== "issued") return "Only draft or issued orders can be cancelled.";
        if (arrivalOf(po, inventory.movements) === "arrived" || activeGrn(id, state.receipts)) {
          return "The goods have already arrived. Create a goods receipt (or void the pending one) instead of cancelling.";
        }
        inventory.cancelExpected(po.movementIds);
        dispatch({ type: "cancelOrder", id });
        return null;
      },

      // ---------- goods receipts ----------
      createReceipt: (input) => {
        const po = checkReceipt(input);
        if (typeof po === "string") return fail(po);
        const id = `RC-${nextNumber(state.receipts.map((r) => r.id), 1000)}`;
        dispatch({
          type: "createReceipt",
          receipt: {
            id,
            grnNumber: `GRN-${nextNumber(state.receipts.map((r) => r.grnNumber), 6000)}`,
            poId: po.id,
            supplierId: po.supplierId,
            warehouseId: input.warehouseId,
            receivedOn: input.receivedOn,
            receivedById: input.receivedById,
            status: "pending",
            acceptedQty: input.acceptedQty,
            invoiceAmount: round2(input.invoiceAmount),
            voidReason: null,
          },
        });
        return { ok: true, id };
      },

      updateReceipt: (id, input) => {
        const existing = receiptsById[id];
        if (!existing) return "Goods receipt not found.";
        if (existing.status !== "pending") return "Only pending receipts can be changed.";
        const po = checkReceipt({ ...input, poId: existing.poId }, id);
        if (typeof po === "string") return po;
        dispatch({
          type: "updateReceipt",
          receipt: {
            ...existing,
            warehouseId: input.warehouseId,
            receivedOn: input.receivedOn,
            receivedById: input.receivedById,
            acceptedQty: input.acceptedQty,
            invoiceAmount: round2(input.invoiceAmount),
          },
        });
        return null;
      },

      confirmReceipt: (id) => {
        const grn = receiptsById[id];
        if (!grn) return "Goods receipt not found.";
        if (grn.status !== "pending") return "This receipt has already been confirmed or voided.";
        const po = checkReceipt(grn, id);
        if (typeof po === "string") return po;

        const ordered = poUnits(po);
        const terms = currentContract(po.supplierId, state.contracts)?.paymentTermsDays ?? DEFAULT_PAYMENT_TERMS_DAYS;
        const num = po.id.split("-")[1];
        dispatch({
          type: "confirmReceipt",
          id,
          delivery: {
            id: `D-${num}`,
            poId: po.id,
            supplierId: po.supplierId,
            orderedOn: po.createdOn,
            promisedOn: po.expectedOn,
            receivedOn: grn.receivedOn,
            orderedQty: ordered,
            receivedQty: grn.acceptedQty,
            expectedValue: round2((poTotal(po) * grn.acceptedQty) / ordered),
            invoicedValue: grn.invoiceAmount,
          },
          note: {
            id: `PN-${nextNumber(state.paymentNotes.map((n) => n.id), 8000)}`,
            poId: po.id,
            supplierId: po.supplierId,
            amount: grn.invoiceAmount,
            sentOn: DEMO_TODAY,
            dueOn: addDays(DEMO_TODAY, terms),
            paidOn: null,
            status: "sent",
          },
        });
        return null;
      },

      voidReceipt: (id, reason) => {
        const grn = receiptsById[id];
        if (!grn) return "Goods receipt not found.";
        if (grn.status !== "pending") return "Only a pending receipt can be voided. A confirmed receipt has already gone to Finance.";
        if (!reason.trim()) return "Enter the reason for voiding.";
        dispatch({ type: "voidReceipt", id, reason: reason.trim() });
        return null;
      },

      markNotePaid: (id) => dispatch({ type: "markNotePaid", id, paidOn: DEMO_TODAY }),

      // ---------- performance ----------
      createPerformance: ({ supplierId, periodStart, periodEnd }) => {
        if (!suppliersById[supplierId]) return fail("Choose a supplier.");
        const error = validatePerformancePeriod(supplierId, periodStart, periodEnd, state.performance);
        if (error) return fail(error);
        const figures = performanceFor(supplierId, periodStart, periodEnd, state.deliveries);
        if (!figures) return fail("This supplier has no confirmed deliveries in this period, so there is nothing to score.");
        const id = `SP-${pad3(nextNumber(state.performance.map((p) => p.id), 0))}`;
        dispatch({ type: "addPerformance", record: { id, supplierId, periodStart, periodEnd, ...figures } });
        return { ok: true, id };
      },

      updatePerformance: (id, { periodStart, periodEnd }) => {
        const existing = state.performance.find((p) => p.id === id);
        if (!existing) return "Performance record not found.";
        const error = validatePerformancePeriod(existing.supplierId, periodStart, periodEnd, state.performance, id);
        if (error) return error;
        const figures = performanceFor(existing.supplierId, periodStart, periodEnd, state.deliveries);
        if (!figures) return "This supplier has no confirmed deliveries in this period, so there is nothing to score.";
        dispatch({ type: "updatePerformance", record: { ...existing, periodStart, periodEnd, ...figures } });
        return null;
      },

      deletePerformance: (id) => {
        if (!state.performance.some((p) => p.id === id)) return "Performance record not found.";
        dispatch({ type: "deletePerformance", id });
        return null;
      },
    };
  }, [state, inventory, employeesById, meId]);

  return <SupplierContext.Provider value={value}>{children}</SupplierContext.Provider>;
}

export function useSupplier(): SupplierContextValue {
  const ctx = useContext(SupplierContext);
  if (!ctx) throw new Error("useSupplier must be used inside <SupplierProvider>");
  return ctx;
}
