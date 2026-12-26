/** Shapes returned by the NestJS Supplier and Inventory endpoints. */
export type Person = { id: number; email: string; firstName: string | null; lastName: string | null };

export type Supplier = {
  id: number; firstName: string; lastName: string; designation: string; companyName: string; email: string; phone: string;
  address: string; category: string; leadTimeDays: number; status: "active" | "on-hold"; rating: number; createdAt: string;
};
export type Contract = {
  id: number; supplierId: number; contractNumber: string; title: string; startDate: string; endDate: string; status: "active" | "terminated";
  paymentTermsDays: number; description: string | null; fileName: string | null; fileSize: number | null; fileType: string | null;
  prices: { productId: number; unitPrice: number }[];
};
export type Requisition = {
  id: number; productId: number; quantity: number; supplierId: number; unitPrice: number; department: "inventory"; reason: string;
  requesterId: number | null; requester: Person | null; decider: Person | null; purchaseOrderId: number | null;
  status: "pending" | "approved" | "rejected" | "ordered"; createdAt: string;
};
export type Order = {
  id: number; poNumber: string; supplierId: number; orderDate: string; expectedDate: string; requisitionId: number | null;
  status: "draft" | "issued" | "received" | "closed" | "cancelled"; paymentNoteId: number | null;
  items: { id: number; productId: number; quantity: number; unitPrice: number }[];
  goodsFlow: { id: number; poItemId: number; status: "in_transit" | "received" | "available" }[];
};
export type Receipt = {
  id: number; grnNumber: string; purchaseOrderId: number; supplierId: number; warehouseId: number; receivedDate: string; receivedBy: number;
  status: "pending" | "confirmed" | "voided"; acceptedQuantity: number; invoiceAmount: number; voidReason: string | null;
  items: { purchaseOrderItemId: number; acceptedQuantity: number }[];
};
export type Delivery = {
  id: number; purchaseOrderId: number; supplierId: number; orderedOn: string; promisedOn: string; receivedOn: string;
  orderedQty: number; receivedQty: number; expectedValue: number; invoicedValue: number;
};
export type Note = {
  id: number; purchaseOrderId: number; supplierId: number; amount: number; sentOn: string; dueOn: string; paidOn: string | null; status: "sent" | "paid";
};
export type Performance = { id: number; supplierId: number; periodStart: string; periodEnd: string; qualityPerformance: number; overallScore: number };
export type Item = { id: number; sku: string; name: string; uom: string; location: string | null; quantity: number; minStock: number; reorderQty: number };
export type Warehouse = { warehouseId: number; name: string; isActive: boolean };
