import type { SupplierData } from "@/common/type";
import { call, fetchAll } from "./client";
import { code, num } from "./ids";
import type * as Api from "./types";

export const EMPTY: SupplierData = {
  suppliers: [],
  contracts: [],
  requisitions: [],
  orders: [],
  receipts: [],
  deliveries: [],
  paymentNotes: [],
  performance: [],
  items: [],
  movements: [],
  warehouses: [],
  employees: [],
};

const day = (value: string) => value.slice(0, 10);

/** Loads everything the Supplier and Finance screens show, and turns it into the shapes they already use. */
export async function loadSupplierData(): Promise<SupplierData> {
  const [suppliers, contracts, requisitions, orders, receipts, deliveries, notes, performance, items, warehouses, receivers] = await Promise.all([
    fetchAll<Api.Supplier>("/api/supplier/suppliers?sort=id&order=ASC"),
    fetchAll<Api.Contract>("/api/supplier/contracts?order=ASC"),
    fetchAll<Api.Requisition>("/api/supplier/requisitions"),
    fetchAll<Api.Order>("/api/supplier/purchase-orders"),
    fetchAll<Api.Receipt>("/api/supplier/goods-receipts"),
    call<Api.Delivery[]>("/api/supplier/deliveries"),
    fetchAll<Api.Note>("/api/supplier/payment-notes"),
    fetchAll<Api.Performance>("/api/supplier/performance"),
    call<Api.Item[]>("/api/supplier/products"),
    call<Api.Warehouse[]>("/api/supplier/warehouses"),
    call<Api.Person[]>("/api/supplier/receivers"),
  ]);

  const skuOf = new Map(items.map((i) => [i.id, i.sku]));
  const sku = (productId: number) => skuOf.get(productId) ?? String(productId);
  const personName = (p: Api.Person) => [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email;
  const inTransit = new Map<number, number>();
  for (const order of orders) {
    for (const flow of order.goodsFlow) {
      const line = order.items.find((l) => l.id === flow.poItemId);
      if (line && flow.status !== "available") inTransit.set(line.productId, (inTransit.get(line.productId) ?? 0) + line.quantity);
    }
  }

  return {
    suppliers: suppliers.map((s) => ({
      id: code.supplier(s.id),
      firstName: s.firstName,
      lastName: s.lastName,
      designation: s.designation,
      name: s.companyName,
      email: s.email,
      phone: s.phone,
      address: s.address || "-",
      category: s.category,
      leadTimeDays: s.leadTimeDays,
      status: s.status,
      rating: s.rating,
      createdAt: day(s.createdAt),
    })),
    // The screens have no "terminated" state, so terminated contracts are not listed.
    contracts: contracts
      .filter((c) => c.status !== "terminated")
      .map((c) => ({
        id: code.contract(c.id),
        supplierId: code.supplier(c.supplierId),
        contractNumber: c.contractNumber,
        title: c.title,
        start: c.startDate,
        end: c.endDate,
        paymentTermsDays: c.paymentTermsDays,
        terms: c.description ?? "",
        file: c.fileName ? { name: c.fileName, size: c.fileSize ?? 0, type: c.fileType ?? "" } : null,
        prices: Object.fromEntries(c.prices.map((p) => [sku(p.productId), p.unitPrice])),
      })),
    requisitions: requisitions.map((r) => ({
      id: code.requisition(r.id),
      requestedBy: r.requester ? personName(r.requester) : "Low-stock alert",
      requesterId: r.requesterId === null ? null : code.user(r.requesterId),
      department: r.department,
      sku: sku(r.productId),
      qty: r.quantity,
      supplierId: code.supplier(r.supplierId),
      unitPrice: r.unitPrice,
      createdOn: day(r.createdAt),
      reason: r.reason,
      status: r.status,
      decidedBy: r.decider ? personName(r.decider) : null,
      poId: r.purchaseOrderId === null ? null : code.order(r.purchaseOrderId),
    })),
    orders: orders.map((o) => ({
      id: o.poNumber,
      supplierId: code.supplier(o.supplierId),
      createdOn: o.orderDate,
      expectedOn: o.expectedDate,
      lines: o.items.map((l) => ({ id: code.line(l.id), sku: sku(l.productId), qty: l.quantity, unitPrice: l.unitPrice })),
      requisitionId: o.requisitionId === null ? null : code.requisition(o.requisitionId),
      movementIds: o.goodsFlow.map((f) => code.movement(f.id)),
      status: o.status,
      paymentNoteId: o.paymentNoteId === null ? null : code.note(o.paymentNoteId),
    })),
    movements: orders.flatMap((o) =>
      o.goodsFlow.map((f) => {
        const line = o.items.find((l) => l.id === f.poItemId);
        return {
          id: code.movement(f.id),
          kind: "inbound" as const,
          ref: o.poNumber,
          sku: sku(line?.productId ?? 0),
          qty: line?.quantity ?? 0,
          stage: f.status === "in_transit" ? ("open" as const) : ("received" as const),
        };
      }),
    ),
    receipts: receipts.map((r) => ({
      id: code.receipt(r.id),
      grnNumber: r.grnNumber,
      poId: code.order(r.purchaseOrderId),
      supplierId: code.supplier(r.supplierId),
      warehouseId: code.warehouse(r.warehouseId),
      receivedOn: r.receivedDate,
      receivedById: code.user(r.receivedBy),
      status: r.status,
      acceptedQty: r.acceptedQuantity,
      acceptedByLine: Object.fromEntries(r.items.map((l) => [code.line(l.purchaseOrderItemId), l.acceptedQuantity])),
      invoiceAmount: r.invoiceAmount,
      voidReason: r.voidReason,
    })),
    deliveries: deliveries.map((d) => ({ ...d, id: `D-${d.id}`, poId: code.order(d.purchaseOrderId), supplierId: code.supplier(d.supplierId) })),
    paymentNotes: notes.map((n) => ({
      id: code.note(n.id),
      poId: code.order(n.purchaseOrderId),
      supplierId: code.supplier(n.supplierId),
      amount: n.amount,
      sentOn: n.sentOn,
      dueOn: n.dueOn,
      paidOn: n.paidOn,
      status: n.status,
    })),
    performance: performance.map((p) => ({
      id: code.performance(p.id),
      supplierId: code.supplier(p.supplierId),
      periodStart: p.periodStart,
      periodEnd: p.periodEnd,
      qualityAcceptanceRate: p.qualityPerformance,
      overallScore: p.overallScore,
    })),
    items: items.map((i) => ({
      sku: i.sku,
      name: i.name,
      uom: i.uom,
      location: i.location ?? "",
      minStock: i.minStock,
      reorderQty: i.reorderQty,
      productId: i.id,
      qty: { available: i.quantity, reserved: 0, damaged: 0, inTransit: inTransit.get(i.id) ?? 0 },
    })),
    warehouses: warehouses.map((w) => ({ id: code.warehouse(num.identity(w.warehouseId)), name: w.name, isActive: w.isActive })),
    employees: receivers.map((p) => ({ id: code.user(p.id), firstName: p.firstName ?? p.email, lastName: p.lastName ?? "", status: "active" as const })),
  };
}
