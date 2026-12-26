"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { REQUISITION_APPROVAL_LIMIT } from "@/common/const";
import type { ContractInput, ReceiptInput, ReorderResult, SaveResult, SupplierContextValue, SupplierData, SupplierInput } from "@/common/type";
import { useSession } from "@/features/session/SessionProvider";
import { addDays } from "@/lib/date";
import { call, errorText } from "./api/client";
import { code, num } from "./api/ids";
import { EMPTY, loadSupplierData } from "./api/load";
import { TODAY } from "./today";
import { requisitionValue } from "./utils";

const SupplierContext = createContext<SupplierContextValue | null>(null);

const API = "/api/supplier";
const byId = <T extends { id: string }>(list: T[]): Record<string, T> => Object.fromEntries(list.map((x) => [x.id, x]));

/**
 * Holds Supplier data from the backend for the /supplier and /finance screens. Every change is sent to the
 * API and the data is read again, so the screens always show what is stored in the database. The backend
 * enforces all business rules; its messages are shown to the user as they are.
 */
export function SupplierProvider({ children }: { children: ReactNode }) {
  const { role, apiUserId } = useSession();
  const section = usePathname().split("/")[1];
  const allowed = role === "super_admin" || role === "admin";
  const active = allowed && (section === "supplier" || section === "finance");

  const [data, setData] = useState<SupplierData>(EMPTY);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const busy = useRef(false);

  const reload = useCallback(async () => {
    try {
      setData(await loadSupplierData());
      setStatus("ready");
      setLoadError(null);
    } catch (error) {
      setLoadError(errorText(error));
      setStatus((s) => (s === "ready" ? s : "error"));
    }
  }, []);

  // Read again when entering the section: Inventory may have received goods in the meantime.
  useEffect(() => {
    if (active) queueMicrotask(() => void reload());
  }, [active, section, reload]);

  const value = useMemo<SupplierContextValue>(() => {
    /** Sends one change, then reloads. Returns what the backend answered, or why it refused. */
    const send = async <T,>(work: () => Promise<T>): Promise<{ ok: true; body: T } | { ok: false; reason: string }> => {
      if (busy.current) return { ok: false, reason: "Still saving the previous change. Please try again." };
      busy.current = true;
      setActionError(null);
      try {
        const body = await work();
        await reload();
        return { ok: true, body };
      } catch (error) {
        return { ok: false, reason: errorText(error) };
      } finally {
        busy.current = false;
      }
    };
    const run = async (work: () => Promise<unknown>): Promise<string | null> => {
      const result = await send(work);
      return result.ok ? null : result.reason;
    };
    /** For buttons whose screen shows no message of its own: the reason appears above the page. */
    const report = async (work: () => Promise<unknown>) => {
      const error = await run(work);
      setActionError(error);
      return error;
    };
    const create = async (path: string, body: unknown, toCode: (n: number) => string): Promise<SaveResult> => {
      const result = await send(() => call<{ id: number }>(path, "POST", body));
      return result.ok ? { ok: true, id: toCode(result.body.id) } : result;
    };

    const items = data.items;
    const itemsBySku = Object.fromEntries(items.map((i) => [i.sku, i]));
    const productId = (sku: string) => itemsBySku[sku]?.productId ?? 0;
    const contractPath = (id: string) => `${API}/contracts/${num.contract(id)}`;
    const orderPath = (id: string) => `${API}/purchase-orders/${num.order(id)}`;

    const supplierBody = ({ name, category, ...rest }: SupplierInput) => ({ ...rest, companyName: name, category });
    const contractBody = ({ contractNumber, title, paymentTermsDays, start, end, terms, file }: ContractInput) => ({
      contractNumber,
      title,
      paymentTermsDays,
      startDate: start,
      endDate: end,
      description: terms,
      fileName: file?.name ?? null,
      fileSize: file?.size ?? null,
      fileType: file?.type ?? null,
    });
    const receiptBody = ({ warehouseId, receivedOn, receivedById, acceptedQty, invoiceAmount, lines }: ReceiptInput) => ({
      warehouseId: num.warehouse(warehouseId),
      receivedDate: receivedOn,
      receivedBy: num.user(receivedById),
      invoiceAmount: Math.round(invoiceAmount * 100) / 100,
      ...(lines
        ? { items: lines.map((l) => ({ purchaseOrderItemId: num.line(l.lineId), acceptedQuantity: l.qty })) }
        : { acceptedQuantity: acceptedQty }),
    });

    return {
      ...data,
      itemsBySku,
      employeesById: byId(data.employees),
      suppliersById: byId(data.suppliers),
      ordersById: byId(data.orders),
      receiptsById: byId(data.receipts),
      meId: code.user(apiUserId),
      status,
      loadError,
      actionError,
      reload,

      canApprove: (r) =>
        r.status === "pending" &&
        allowed &&
        r.requesterId !== code.user(apiUserId) &&
        (role === "super_admin" || requisitionValue(r) <= REQUISITION_APPROVAL_LIMIT),
      approverLabel: (r) => (requisitionValue(r) > REQUISITION_APPROVAL_LIMIT ? "a Super Admin" : "an Admin"),

      // ---------- suppliers ----------
      addSupplier: (input) => create(`${API}/suppliers`, supplierBody(input), code.supplier),
      updateSupplier: (id, input) => run(() => call(`${API}/suppliers/${num.supplier(id)}`, "PATCH", supplierBody(input))),
      deleteSupplier: (id) => run(() => call(`${API}/suppliers/${num.supplier(id)}`, "DELETE")),
      setSupplierStatus: (id, next) => report(() => call(`${API}/suppliers/${num.supplier(id)}`, "PATCH", { status: next })),

      // ---------- contracts ----------
      createContract: (input) => create(`${API}/contracts`, { ...contractBody(input), supplierId: num.supplier(input.supplierId) }, code.contract),
      updateContract: (id, input) => run(() => call(contractPath(id), "PATCH", contractBody(input))),
      deleteContract: (id) => run(() => call(contractPath(id), "DELETE")),
      setContractPrice: (contractId, sku, price) =>
        report(() => call(`${contractPath(contractId)}/prices/${productId(sku)}`, "PUT", { unitPrice: price })),
      renewContract: (id) => {
        const contract = data.contracts.find((c) => c.id === id);
        if (!contract) return Promise.resolve("Contract not found.");
        // Extend by a year from the later of today and the current end date.
        const end = addDays(contract.end > TODAY ? contract.end : TODAY, 365);
        return run(() => call(contractPath(id), "PATCH", { endDate: end }));
      },

      // ---------- requisitions ----------
      requestReorder: async (sku): Promise<ReorderResult> => {
        const result = await send(() => call<{ id: number }>(`${API}/requisitions`, "POST", { productId: productId(sku) }));
        return result.ok ? { ok: true, id: code.requisition(result.body.id) } : result;
      },
      decideRequisition: (id, decision) => report(() => call(`${API}/requisitions/${num.requisition(id)}/decision`, "PATCH", { decision })),

      // ---------- purchase orders ----------
      createOrder: ({ supplierId, lines, requisitionId, orderDate, expectedOn, draft }) =>
        create(
          `${API}/purchase-orders`,
          {
            supplierId: num.supplier(supplierId),
            items: lines.map((l) => ({ productId: productId(l.sku), quantity: l.qty })),
            requisitionId: requisitionId ? num.requisition(requisitionId) : undefined,
            orderDate,
            expectedDate: expectedOn,
            draft,
          },
          code.order,
        ),
      updateOrderDetails: (id, { orderDate, expectedOn }) => run(() => call(orderPath(id), "PATCH", { orderDate, expectedDate: expectedOn })),
      addOrderLine: (id, sku, qty) => run(() => call(`${orderPath(id)}/items`, "POST", { productId: productId(sku), quantity: qty })),
      updateOrderLine: (id, lineId, qty) => run(() => call(`${orderPath(id)}/items/${num.line(lineId)}`, "PATCH", { quantity: qty })),
      removeOrderLine: (id, lineId) => run(() => call(`${orderPath(id)}/items/${num.line(lineId)}`, "DELETE")),
      issueOrder: (id) => run(() => call(`${orderPath(id)}/status`, "PATCH", { status: "issued" })),
      cancelOrder: (id) => run(() => call(`${orderPath(id)}/status`, "PATCH", { status: "cancelled" })),

      // ---------- goods receipts ----------
      createReceipt: (input) => create(`${API}/goods-receipts`, { ...receiptBody(input), purchaseOrderId: num.order(input.poId) }, code.receipt),
      updateReceipt: (id, input) => run(() => call(`${API}/goods-receipts/${num.receipt(id)}`, "PATCH", receiptBody(input))),
      confirmReceipt: (id) => run(() => call(`${API}/goods-receipts/${num.receipt(id)}/confirm`, "POST")),
      voidReceipt: (id, reason) => run(() => call(`${API}/goods-receipts/${num.receipt(id)}/void`, "POST", { reason })),
      markNotePaid: (id) => report(() => call(`${API}/payment-notes/${num.note(id)}/pay`, "PATCH")),

      // ---------- performance ----------
      createPerformance: ({ supplierId, ...period }) =>
        create(`${API}/performance`, { supplierId: num.supplier(supplierId), ...period }, code.performance),
      updatePerformance: (id, { periodStart, periodEnd }) =>
        run(() => call(`${API}/performance/${num.performance(id)}`, "PATCH", { periodStart, periodEnd })),
      deletePerformance: (id) => run(() => call(`${API}/performance/${num.performance(id)}`, "DELETE")),
    };
  }, [data, status, loadError, actionError, reload, role, apiUserId, allowed]);

  return <SupplierContext.Provider value={value}>{children}</SupplierContext.Provider>;
}

export function useSupplier(): SupplierContextValue {
  const ctx = useContext(SupplierContext);
  if (!ctx) throw new Error("useSupplier must be used inside <SupplierProvider>");
  return ctx;
}
