import type {
  AvailabilityLine,
  Invoice,
  InvoiceDisplayStatus,
  ItemsBySku,
  QuoteLine,
} from "@/common/type";
import { todayIso } from "@/lib/date";

/** Checks quote/order lines against live stock. Lines for the same SKU are added together. */
export function checkAvailability(lines: QuoteLine[], itemsBySku: ItemsBySku): AvailabilityLine[] {
  const needed = new Map<string, number>();
  for (const l of lines) needed.set(l.sku, (needed.get(l.sku) ?? 0) + l.qty);

  return [...needed].map(([sku, qty]) => {
    const item = itemsBySku[sku];
    const available = item?.qty.available ?? 0;
    return {
      sku,
      qty,
      available,
      inTransit: item?.qty.inTransit ?? 0,
      ok: available >= qty,
      shortBy: Math.max(0, qty - available),
    };
  });
}

/** Orders that still have to leave the warehouse. */
export const isToShip = (o: { status: string }) => o.status !== "shipped" && o.status !== "cancelled";

export const invoiceBalance = (inv: Invoice) => Math.max(0, inv.amount - inv.paidAmount);

export function invoiceDisplayStatus(inv: Invoice): InvoiceDisplayStatus {
  if (inv.status === "paid") return "paid";
  if (inv.status === "requested") return "requested";
  return inv.dueOn && inv.dueOn < todayIso() ? "overdue" : "issued";
}
