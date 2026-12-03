import type { SupplierAction, SupplierState } from "@/common/type";
import { canApprove, contractDeleteBlocker, supplierDeleteBlocker } from "./utils";

export function supplierReducer(state: SupplierState, action: SupplierAction): SupplierState {
  switch (action.type) {
    case "addSupplier":
      return { ...state, suppliers: [...state.suppliers, action.supplier] };

    case "updateSupplier":
      return { ...state, suppliers: state.suppliers.map((s) => (s.id === action.supplier.id ? action.supplier : s)) };

    case "deleteSupplier":
      // Never leave contracts, orders, receipts or records pointing at a supplier that is gone.
      if (supplierDeleteBlocker(state, action.id)) return state;
      return { ...state, suppliers: state.suppliers.filter((s) => s.id !== action.id) };

    case "setSupplierStatus":
      return { ...state, suppliers: state.suppliers.map((s) => (s.id === action.id ? { ...s, status: action.status } : s)) };

    case "addContract":
      return { ...state, contracts: [...state.contracts, action.contract] };

    case "updateContract":
      return { ...state, contracts: state.contracts.map((c) => (c.id === action.contract.id ? action.contract : c)) };

    case "deleteContract": {
      const contract = state.contracts.find((c) => c.id === action.id);
      if (!contract || contractDeleteBlocker(state, contract)) return state;
      return { ...state, contracts: state.contracts.filter((c) => c.id !== action.id) };
    }

    case "setContractPrice":
      return {
        ...state,
        contracts: state.contracts.map((c) =>
          c.id === action.contractId ? { ...c, prices: { ...c.prices, [action.sku]: action.price } } : c,
        ),
      };

    case "renewContract":
      return { ...state, contracts: state.contracts.map((c) => (c.id === action.contractId ? { ...c, end: action.end } : c)) };

    case "createRequisition":
      return { ...state, requisitions: [action.requisition, ...state.requisitions] };

    case "decideRequisition": {
      // Approval control: only the responsible approver may decide, never the requester.
      const req = state.requisitions.find((r) => r.id === action.id);
      if (!req || !canApprove(req, action.byId)) return state;
      return {
        ...state,
        requisitions: state.requisitions.map((r) => (r.id === action.id ? { ...r, status: action.decision, decidedBy: action.byId } : r)),
      };
    }

    case "createOrder":
      return {
        ...state,
        orders: [action.order, ...state.orders],
        requisitions: state.requisitions.map((r) =>
          r.id === action.order.requisitionId ? { ...r, status: "ordered", poId: action.order.id } : r,
        ),
      };

    case "replaceOrder":
      return { ...state, orders: state.orders.map((o) => (o.id === action.order.id && o.status === "draft" ? action.order : o)) };

    case "issueOrder":
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.id === action.id && o.status === "draft" ? { ...o, status: "issued", movementIds: action.movementIds, lines: action.lines } : o,
        ),
      };

    case "cancelOrder": {
      const order = state.orders.find((o) => o.id === action.id);
      if (!order || (order.status !== "draft" && order.status !== "issued")) return state;
      return {
        ...state,
        orders: state.orders.map((o) => (o.id === action.id ? { ...o, status: "cancelled" } : o)),
        // A requisition whose order was cancelled can be turned into a new order again.
        requisitions: state.requisitions.map((r) => (r.poId === action.id ? { ...r, status: "approved", poId: null } : r)),
      };
    }

    case "createReceipt":
      return { ...state, receipts: [action.receipt, ...state.receipts] };

    case "updateReceipt":
      return {
        ...state,
        receipts: state.receipts.map((r) => (r.id === action.receipt.id && r.status === "pending" ? action.receipt : r)),
      };

    case "voidReceipt":
      return {
        ...state,
        receipts: state.receipts.map((r) =>
          r.id === action.id && r.status === "pending" ? { ...r, status: "voided", voidReason: action.reason } : r,
        ),
      };

    case "confirmReceipt": {
      const receipt = state.receipts.find((r) => r.id === action.id);
      if (!receipt || receipt.status !== "pending") return state;
      return {
        ...state,
        receipts: state.receipts.map((r) => (r.id === action.id ? { ...r, status: "confirmed" } : r)),
        orders: state.orders.map((o) => (o.id === receipt.poId ? { ...o, status: "received", paymentNoteId: action.note.id } : o)),
        deliveries: [action.delivery, ...state.deliveries],
        paymentNotes: [action.note, ...state.paymentNotes],
      };
    }

    case "markNotePaid":
      return {
        ...state,
        paymentNotes: state.paymentNotes.map((n) => (n.id === action.id && n.status === "sent" ? { ...n, status: "paid", paidOn: action.paidOn } : n)),
        // Once the supplier is paid the order is closed.
        orders: state.orders.map((o) => (o.paymentNoteId === action.id && o.status === "received" ? { ...o, status: "closed" } : o)),
      };

    case "addPerformance":
      return { ...state, performance: [action.record, ...state.performance] };

    case "updatePerformance":
      return { ...state, performance: state.performance.map((p) => (p.id === action.record.id ? action.record : p)) };

    case "deletePerformance":
      return { ...state, performance: state.performance.filter((p) => p.id !== action.id) };
  }
}
