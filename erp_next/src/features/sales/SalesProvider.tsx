"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { FULFILLMENT_TEAM, ROUTES } from "@/common/const";
import type { PriceRule, SalesContextValue } from "@/common/type";
import { useSession } from "@/features/session/SessionProvider";
import { setAuthState } from "@/features/session/authStore";
import { canAccessHref } from "@/lib/access";
import { ApiError } from "@/lib/api";
import {
  fetchAll, salesRequest, toCustomer, toInvoices, toLine, toOrders, toProduct, toQuotes,
  type ApiCustomer, type ApiInvoice, type ApiLine, type ApiLog, type ApiOrder, type ApiProduct, type ApiQuote, type Loaded,
} from "./api";

const SalesContext = createContext<SalesContextValue | null>(null);

type Data = Loaded & { products: ApiProduct[]; priceRules: PriceRule[] };
const EMPTY: Data = { customers: [], quotes: [], orders: [], invoices: [], logs: [], products: [], priceRules: [] };

async function load(): Promise<Data> {
  const [customers, quotes, orders, priceRules, invoices, logs, products] = await Promise.all([
    fetchAll<ApiCustomer>("/customers"),
    fetchAll<ApiQuote>("/quotations"),
    fetchAll<ApiOrder>("/orders"),
    fetchAll<PriceRule>("/price-rules"),
    salesRequest<ApiInvoice[]>("/invoices"),
    salesRequest<ApiLog[]>("/communications"),
    salesRequest<ApiProduct[]>("/products"),
  ]);
  return { customers, quotes, orders, priceRules, invoices, logs, products };
}

/**
 * Holds Sales data for every /sales screen (and the invoices Finance reads). Everything comes from
 * the backend, and the lists are reloaded after each write so all screens agree.
 */
export function SalesProvider({ children }: { children: ReactNode }) {
  const allowed = canAccessHref(useSession().role, ROUTES.sales.overview);
  const [data, setData] = useState<Data>(EMPTY);
  const [loading, setLoading] = useState(allowed);
  const [error, setError] = useState<string | null>(null);

  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) setAuthState({ status: "unauthenticated" });
    setError(e instanceof Error ? e.message : "Something went wrong.");
  }, []);

  const reload = useCallback(() => load().then(setData, fail), [fail]);

  useEffect(() => {
    if (allowed) void reload().finally(() => setLoading(false));
  }, [allowed, reload]);

  const value = useMemo<SalesContextValue>(() => {
    const skuOf = new Map(data.products.map((p) => [p.id, p.sku]));
    const code = new Map(data.customers.map((c) => [c.id, c.customerCode]));
    const customers = data.customers.map(toCustomer).reverse();
    const quotes = toQuotes(data, code, skuOf);
    const orders = toOrders(data, code, skuOf);
    const products = data.products.map(toProduct);
    const itemsBySku = Object.fromEntries(products.map((p) => [p.sku, p]));

    // The screens use document numbers; the API uses numeric ids.
    const customerKey = (id: string) => data.customers.find((c) => c.customerCode === id)?.id;
    const quoteKey = (id: string) => data.quotes.find((q) => q.number === id)?.id;
    const orderKey = (id: string) => data.orders.find((o) => o.number === id)?.id;
    const invoiceKey = (id: string) => data.invoices.find((i) => i.number === id)?.id;
    const toItems = (lines: { sku: string; qty: number }[]) =>
      lines.map((l) => ({ productId: itemsBySku[l.sku]?.id, quantity: l.qty }));

    /** Sends one write, then reloads. Resolves to null when the server refuses it. */
    const write = async <T,>(...args: Parameters<typeof salesRequest>): Promise<{ data: T } | null> => {
      setError(null);
      try {
        const result = await salesRequest<T>(...args);
        await reload();
        return { data: result };
      } catch (e) {
        fail(e);
        return null;
      }
    };
    const ok = async (...args: Parameters<typeof salesRequest>) => (await write(...args)) !== null;

    return {
      loading,
      error,
      refresh: reload,
      products,
      itemsBySku,
      priceRules: data.priceRules,
      customers,
      quotes,
      orders,
      invoices: toInvoices(data, code),
      // Each order is one notification to the fulfillment team.
      handoffs: orders.map((o) => {
        const units = o.lines.reduce((t, l) => t + l.qty, 0);
        return {
          id: `H-${o.id}`,
          orderId: o.id,
          team: FULFILLMENT_TEAM,
          message: `${FULFILLMENT_TEAM} team notified to pick, pack and ship ${o.id} (${o.lines.length} line${o.lines.length === 1 ? "" : "s"}, ${units} units).`,
          at: o.placedOn,
        };
      }),
      communications: data.logs.map((l) => ({
        id: String(l.id), customerId: code.get(l.customerId) ?? "", type: l.type, summary: l.summary, by: l.loggedBy, at: l.createdAt.slice(0, 10),
      })),
      customersById: Object.fromEntries(customers.map((c) => [c.id, c])),
      quotesById: Object.fromEntries(quotes.map((q) => [q.id, q])),
      ordersById: Object.fromEntries(orders.map((o) => [o.id, o])),

      addCustomer: async ({ name, contact, email, phone, tier, paymentTermsDays }) => {
        const saved = await write<ApiCustomer>("/customers", "POST", { companyName: name, contactName: contact, email, phone, tier, paymentTermsDays });
        return saved?.data.customerCode ?? null;
      },
      logCommunication: (customerId, type, summary) => ok(`/customers/${customerKey(customerId)}/communications`, "POST", { type, summary }),
      previewQuote: async (customerId, lines) => {
        const priced = await salesRequest<ApiLine[]>("/quotations/preview", "POST", { customerId: customerKey(customerId), items: toItems(lines) });
        return priced.map(toLine(skuOf));
      },
      createQuote: async ({ customerId, lines, send }) => {
        const saved = await write<ApiQuote>("/quotations", "POST", {
          customerId: customerKey(customerId), items: toItems(lines), status: send ? "sent" : "draft",
        });
        return saved?.data.number ?? null;
      },
      createOrder: ({ customerId, lines, deliveryDate }) =>
        ok("/orders", "POST", { customerId: customerKey(customerId), items: toItems(lines), ...(deliveryDate && { deliveryDate }) }),
      sendQuote: (id) => ok(`/quotations/${quoteKey(id)}/status`, "PATCH", { status: "sent" }),
      decideQuote: (id, status) => ok(`/quotations/${quoteKey(id)}/status`, "PATCH", { status }),
      convertQuote: (id) => ok(`/quotations/${quoteKey(id)}/convert`, "POST"),
      setOrderStatus: (id, status) => ok(`/orders/${orderKey(id)}/status`, "PATCH", { status }),
      signalFinance: (id) => ok(`/orders/${orderKey(id)}/invoice`, "POST"),
      issueInvoice: (id) => ok(`/invoices/${invoiceKey(id)}/issue`, "PATCH"),
      recordPayment: (id, amount) => ok(`/invoices/${invoiceKey(id)}/payments`, "POST", { amount }),
      addPriceRule: (rule) => ok("/price-rules", "POST", rule),
      setPriceRuleStatus: (id, status) => ok(`/price-rules/${id}`, "PATCH", { status }),
      removePriceRule: (id) => ok(`/price-rules/${id}`, "DELETE"),
    };
  }, [data, loading, error, reload, fail]);

  return <SalesContext.Provider value={value}>{children}</SalesContext.Provider>;
}

export function useSales(): SalesContextValue {
  const ctx = useContext(SalesContext);
  if (!ctx) throw new Error("useSales must be used inside <SalesProvider>");
  return ctx;
}
