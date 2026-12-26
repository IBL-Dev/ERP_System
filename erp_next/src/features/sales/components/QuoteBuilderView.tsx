"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ROUTES, TIER_LABEL } from "@/common/const";
import type { Column, QuoteLine } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { DescriptionList } from "@/components/ui/DescriptionList";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { NumberInput } from "@/components/ui/NumberInput";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { todayIso } from "@/lib/date";
import { formatMoney, formatNumber } from "@/lib/format";
import { lineTotal, linesSubtotal, linesTotal } from "@/lib/pricing";
import { useSales } from "../SalesProvider";
import { checkAvailability } from "../utils";

type Draft = { sku: string; qty: number };

/** Builds a quote, or with mode="order" a sales order placed directly. Both are priced by the server. */
export function QuoteBuilderView({ mode = "quote" }: { mode?: "quote" | "order" }) {
  const isOrder = mode === "order";
  const router = useRouter();
  const { customers, customersById, products, itemsBySku, priceRules, createQuote, createOrder, previewQuote } = useSales();

  // Only products with an active quantity price can be quoted.
  const sellable = products.filter((p) => priceRules.some((r) => r.ruleType === "quantity_price" && r.status === "active" && r.productId === p.id));
  const [pickedCustomer, setCustomerId] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [pickedSku, setSku] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  // Next keeps this page's state while it is hidden, so the defaults are worked out on every render:
  // a list that was empty on the first visit must not leave the choice blank.
  const activeCustomers = customers.filter((c) => c.status === "active");
  const customerId = activeCustomers.some((c) => c.id === pickedCustomer) ? pickedCustomer : (activeCustomers[0]?.id ?? "");
  const sku = sellable.some((p) => p.sku === pickedSku) ? pickedSku : (sellable[0]?.sku ?? "");
  const [qty, setQty] = useState("1");
  const [error, setError] = useState<string | null>(null);

  const customer = customersById[customerId];
  const tier = customer?.tier ?? "standard";
  // The server prices the draft, so what is shown is what will be saved.
  const [priced, setPriced] = useState<QuoteLine[]>([]);
  useEffect(() => {
    let current = true;
    if (!customerId || drafts.length === 0) return;
    previewQuote(customerId, drafts).then(
      (result) => current && (setPriced(result), setError(null)),
      (e: Error) => current && setError(e.message),
    );
    return () => {
      current = false;
    };
    // previewQuote changes whenever data reloads; only the draft should trigger a new price.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId, drafts]);
  const lines = drafts.map((d) => priced.find((l) => l.sku === d.sku && l.qty === d.qty) ?? { sku: d.sku, qty: d.qty, unitPrice: 0, discountPct: 0, total: 0 });
  const stock = Object.fromEntries(checkAvailability(lines, itemsBySku).map((l) => [l.sku, l]));

  const customerOptions = activeCustomers.map((c) => ({ value: c.id, label: `${c.name} (${TIER_LABEL[c.tier]})` }));
  const productOptions = sellable.map((i) => ({ value: i.sku, label: `${i.sku} – ${i.name} (${formatNumber(i.qty.available)} available now)` }));

  const addLine = () => {
    const n = Number(qty);
    if (!sku) return setError("No product has a price yet. Add one under Pricing rules.");
    if (!Number.isInteger(n) || n < 1) return setError("Enter a whole quantity of 1 or more.");
    setError(null);
    setDrafts((prev) =>
      prev.some((d) => d.sku === sku) ? prev.map((d) => (d.sku === sku ? { ...d, qty: d.qty + n } : d)) : [...prev, { sku, qty: n }],
    );
    setQty("1");
  };

  const save = async (send: boolean) => {
    if (!customerId) return setError("Choose a customer.");
    if (drafts.length === 0) return setError("Add at least one product.");
    const id = await createQuote({ customerId, lines: drafts, send });
    if (!id) return;
    setDrafts([]);
    router.push(ROUTES.sales.quote(id));
  };

  const placeOrder = async () => {
    if (!customerId) return setError("Choose a customer.");
    if (drafts.length === 0) return setError("Add at least one product.");
    if (deliveryDate && deliveryDate < todayIso()) return setError("The delivery date cannot be in the past.");
    if (!(await createOrder({ customerId, lines: drafts, deliveryDate }))) return;
    setDrafts([]);
    setDeliveryDate("");
    router.push(ROUTES.sales.orders);
  };

  const columns: Column<QuoteLine>[] = [
    {
      key: "item",
      header: "Item",
      cell: (l) => (
        <div>
          <p className="font-medium">{itemsBySku[l.sku]?.name ?? l.sku}</p>
          <p className="text-xs text-ink-muted">{l.sku}</p>
        </div>
      ),
    },
    {
      key: "qty",
      header: "Qty",
      align: "right",
      cell: (l) => (
        <NumberInput
          value={l.qty}
          min={1}
          label={`Quantity of ${l.sku}`}
          onCommit={(n) => setDrafts((prev) => prev.map((d) => (d.sku === l.sku ? { ...d, qty: n } : d)))}
        />
      ),
    },
    {
      key: "price",
      header: "Unit price",
      align: "right",
      cell: (l) => (
        <div>
          <p>{formatMoney(l.unitPrice)}</p>
        </div>
      ),
    },
    { key: "disc", header: "Discount", align: "right", cell: (l) => `${l.discountPct}%` },
    { key: "total", header: "Line total", align: "right", cell: (l) => <strong>{formatMoney(lineTotal(l))}</strong> },
    {
      key: "stock",
      header: "Stock now",
      cell: (l) => {
        const s = stock[l.sku];
        return s?.ok ? (
          <StatusBadge tone="success">{formatNumber(s.available)} available</StatusBadge>
        ) : (
          <StatusBadge tone="warning">Only {formatNumber(s?.available ?? 0)} available</StatusBadge>
        );
      },
    },
    {
      key: "remove",
      header: "Remove",
      cell: (l) => (
        <Button size="sm" variant="secondary" onClick={() => setDrafts((prev) => prev.filter((d) => d.sku !== l.sku))}>
          Remove
        </Button>
      ),
    },
  ];

  const subtotal = linesSubtotal(lines);
  const total = linesTotal(lines);
  const anyShort = Object.values(stock).some((s) => !s.ok);

  return (
    <>
      <PageHeader
        title={isOrder ? "New sales order" : "New quote"}
        code={isOrder ? "SAL03" : "SAL01"}
        description="Pick a customer and add products. Unit prices follow the quantity price breaks, and the customer's tier discount is applied on top."
      />

      <Notice tone="danger">{error}</Notice>

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr] xl:items-start">
        <Panel title="Customer and products" titleId="builder">
          <div className="mt-4 space-y-4">
            <Field label="Customer" htmlFor="quote-customer" hint={customer ? `${TIER_LABEL[tier]} tier` : undefined}>
              <Select id="quote-customer" value={customerId} options={customerOptions} onChange={setCustomerId} />
            </Field>
            {isOrder && (
              <Field label="Delivery date (optional)" htmlFor="order-delivery">
                <Input id="order-delivery" type="date" min={todayIso()} value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
              </Field>
            )}
            <Field label="Product" htmlFor="quote-product">
              <Select id="quote-product" value={sku} options={productOptions} onChange={setSku} />
            </Field>
            <Field label="Quantity" htmlFor="quote-qty">
              <Input id="quote-qty" type="number" inputMode="numeric" min={1} step={1} value={qty} onChange={(e) => setQty(e.target.value)} className="tabular-nums" />
            </Field>
            <Button variant="secondary" onClick={addLine}>{isOrder ? "Add to order" : "Add to quote"}</Button>
          </div>
        </Panel>

        <div>
          <DataTable caption={isOrder ? "Order lines" : "Quote lines"} columns={columns} rows={lines} rowKey={(l) => l.sku} empty="No products yet. Add one on the left." />

          {anyShort && !isOrder && (
            <p className="mt-3 text-sm text-ink-muted">
              A stock shortage does not block a quote, but the order cannot be placed until enough stock is available.
            </p>
          )}

          <Panel className="mt-4">
            <DescriptionList
              items={[
                ["Subtotal", formatMoney(subtotal)],
                ["Discount", `-${formatMoney(subtotal - total)}`],
                [isOrder ? "Order total" : "Quote total", <strong key="t">{formatMoney(total)}</strong>],
              ]}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              {isOrder ? (
                <Button onClick={placeOrder} disabled={anyShort}>Place sales order</Button>
              ) : (
                <>
                  <Button variant="secondary" onClick={() => save(false)}>Save as draft</Button>
                  <Button onClick={() => save(true)}>Save and send to customer</Button>
                </>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
