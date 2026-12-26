import type { CommunicationType, Customer, CustomerTier, FulfillmentStage, Invoice, Quote, QuoteLine, QuoteStatus, SalesOrder, SalesProduct } from "@/common/type";
import { apiFetch } from "@/lib/api";

const BASE = "/api/sales";

export type ApiLine = { id: number; productId: number; quantity: number; unitPrice: number; discountPercent: number; subTotal: number };
export type ApiCustomer = {
  id: number; customerCode: string; companyName: string; email: string | null; phone: string | null; address: string | null;
  tier: CustomerTier; accountManager: string; status: Customer["status"]; paymentTermsDays: number; createdAt: string;
  contacts: { contactName: string; isPrimary: boolean }[];
};
export type ApiQuote = { id: number; number: string; customerId: number; quotationDate: string; validUntil: string; status: QuoteStatus; items: ApiLine[] };
export type ApiOrder = { id: number; number: string; customerId: number; quotationId: number | null; orderDate: string; status: FulfillmentStage; items: ApiLine[] };
export type ApiInvoice = {
  id: number; number: string; orderId: number; customerId: number; amount: number; requestedOn: string; issuedOn: string | null;
  dueOn: string | null; paidAmount: number; status: Invoice["status"]; payments: { paidOn: string; amount: number }[];
};
export type ApiLog = { id: number; customerId: number; type: CommunicationType; summary: string; loggedBy: string; createdAt: string };
export type ApiProduct = { id: number; sku: string; name: string; available: number; inTransit: number };

export const salesRequest = <T>(path: string, method: "GET" | "POST" | "PATCH" | "DELETE" = "GET", body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, { method, body });

/** The screens filter in the browser, so every page of a list is loaded. */
export async function fetchAll<T>(path: string): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const body = await salesRequest<{ items: T[]; total: number }>(`${path}?limit=100&page=${page}`);
    all.push(...body.items);
    if (!body.items.length || all.length >= body.total) return all;
  }
}

export const toProduct = ({ available, inTransit, ...p }: ApiProduct): SalesProduct => ({ ...p, qty: { available, inTransit } });

export const toLine = (skuOf: Map<number, string>) => (l: Omit<ApiLine, "id">): QuoteLine => ({
  sku: skuOf.get(l.productId) ?? String(l.productId),
  qty: l.quantity,
  unitPrice: l.unitPrice,
  discountPct: l.discountPercent,
  total: l.subTotal,
});

export const toCustomer = (c: ApiCustomer): Customer => ({
  id: c.customerCode,
  name: c.companyName,
  contact: c.contacts.find((p) => p.isPrimary)?.contactName ?? "-",
  email: c.email ?? "-",
  phone: c.phone ?? "-",
  address: c.address ?? "-",
  tier: c.tier,
  accountManager: c.accountManager,
  paymentTermsDays: c.paymentTermsDays,
  customerSince: c.createdAt.slice(0, 10),
  status: c.status,
});

export type Loaded = {
  customers: ApiCustomer[]; quotes: ApiQuote[]; orders: ApiOrder[]; invoices: ApiInvoice[]; logs: ApiLog[];
};

export function toQuotes({ quotes, orders }: Loaded, code: Map<number, string>, skuOf: Map<number, string>): Quote[] {
  return quotes.map((q) => ({
    id: q.number,
    customerId: code.get(q.customerId) ?? "",
    createdOn: q.quotationDate,
    validUntil: q.validUntil,
    status: q.status,
    lines: q.items.map(toLine(skuOf)),
    orderId: orders.find((o) => o.quotationId === q.id)?.number ?? null,
  }));
}

export function toOrders({ quotes, orders, invoices }: Loaded, code: Map<number, string>, skuOf: Map<number, string>): SalesOrder[] {
  return orders.map((o) => ({
    id: o.number,
    customerId: code.get(o.customerId) ?? "",
    quoteId: quotes.find((q) => q.id === o.quotationId)?.number ?? null,
    placedOn: o.orderDate,
    lines: o.items.map(toLine(skuOf)),
    status: o.status,
    invoiceId: invoices.find((i) => i.orderId === o.id)?.number ?? null,
  }));
}

export function toInvoices({ invoices, orders }: Loaded, code: Map<number, string>): Invoice[] {
  return invoices.map((i) => ({
    id: i.number,
    orderId: orders.find((o) => o.id === i.orderId)?.number ?? String(i.orderId),
    customerId: code.get(i.customerId) ?? "",
    amount: i.amount,
    requestedOn: i.requestedOn,
    issuedOn: i.issuedOn,
    dueOn: i.dueOn,
    paidAmount: i.paidAmount,
    payments: i.payments.map((p) => ({ date: p.paidOn, amount: p.amount })),
    status: i.status,
  }));
}
