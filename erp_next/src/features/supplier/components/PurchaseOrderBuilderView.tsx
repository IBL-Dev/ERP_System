"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ROUTES } from "@/common/const";
import type { Column, PoLine } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { DescriptionList } from "@/components/ui/DescriptionList";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { NumberInput } from "@/components/ui/NumberInput";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { ReadOnlyInput } from "@/components/ui/ReadOnlyInput";
import { Select } from "@/components/ui/Select";
import { addDays } from "@/lib/date";
import { formatMoney, formatNumber } from "@/lib/format";
import { TODAY } from "../today";
import { useSupplier } from "../SupplierProvider";
import { currentContract, nextNumber, orderBlocker, validateOrderDates } from "../utils";

type Draft = { sku: string; qty: number };

export function PurchaseOrderBuilderView() {
  const router = useRouter();
  const { suppliers, contracts, orders, suppliersById, createOrder } = useSupplier();
  const { itemsBySku } = useSupplier();

  // Every supplier is listed; one that cannot be ordered from says why.
  const [selectedId, setSupplierId] = useState("");
  const [orderDate, setOrderDate] = useState<string>(TODAY);
  const [expectedOverride, setExpectedOverride] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [sku, setSku] = useState("");
  const [qty, setQty] = useState("1");
  const [error, setError] = useState<string | null>(null);

  // Worked out on each render, so it stays right when the data is reloaded.
  const supplierId = suppliersById[selectedId] ? selectedId : (suppliers.find((s) => !orderBlocker(s, contracts))?.id ?? suppliers[0]?.id ?? "");
  const supplier = suppliersById[supplierId];
  const blocker = supplier ? orderBlocker(supplier, contracts) : null;
  const canOrder = Boolean(supplier) && !blocker;
  const contract = currentContract(supplierId, contracts);
  const skus = contract && canOrder ? Object.keys(contract.prices) : [];
  const chosenSku = skus.includes(sku) ? sku : (skus[0] ?? "");
  const expectedOn = expectedOverride ?? (supplier ? addDays(orderDate || TODAY, supplier.leadTimeDays) : "");
  const nextPo = `PO-${nextNumber(orders.map((o) => o.id), 4500)}`;

  const supplierOptions = suppliers.length
    ? suppliers.map((s) => {
        const reason = orderBlocker(s, contracts);
        return { value: s.id, label: `${s.id} – ${s.name}${reason ? ` (${reason})` : ""}` };
      })
    : [{ value: "", label: "No suppliers yet" }];
  const productOptions = skus.map((k) => ({ value: k, label: `${k} – ${itemsBySku[k]?.name ?? k} (${formatMoney(contract!.prices[k])})` }));

  const lines: PoLine[] = drafts.map((d, i) => ({ id: `Line ${i + 1}`, ...d, unitPrice: contract?.prices[d.sku] ?? 0 }));
  const total = lines.reduce((t, l) => t + l.qty * l.unitPrice, 0);

  const addLine = () => {
    const n = Number(qty);
    if (!chosenSku) return setError("This supplier has no priced items.");
    if (!Number.isInteger(n) || n < 1) return setError("Enter a whole quantity of 1 or more.");
    setError(null);
    setDrafts((prev) =>
      prev.some((d) => d.sku === chosenSku) ? prev.map((d) => (d.sku === chosenSku ? { ...d, qty: d.qty + n } : d)) : [...prev, { sku: chosenSku, qty: n }],
    );
    setQty("1");
  };

  const save = async (draft: boolean) => {
    if (!supplier) return setError("Choose a supplier.");
    if (drafts.length === 0) return setError("Add at least one item.");
    const dateError = validateOrderDates(orderDate, expectedOn, true);
    if (dateError) return setError(dateError);
    const result = await createOrder({ supplierId, lines: drafts, orderDate, expectedOn, draft });
    if (!result.ok) return setError(result.reason);
    router.push(ROUTES.supplier.order(result.id));
  };

  const columns: Column<PoLine>[] = [
    { key: "sku", header: "Product ID", cell: (l) => l.sku, sortValue: (l) => l.sku },
    { key: "item", header: "Product name", cell: (l) => <span className="font-medium">{itemsBySku[l.sku]?.name ?? l.sku}</span>, sortValue: (l) => itemsBySku[l.sku]?.name ?? l.sku },
    {
      key: "stock",
      header: "In stock / on the way",
      align: "right",
      cell: (l) => `${formatNumber(itemsBySku[l.sku]?.qty.available ?? 0)} / ${formatNumber(itemsBySku[l.sku]?.qty.inTransit ?? 0)}`,
    },
    {
      key: "qty",
      header: "Qty",
      align: "right",
      cell: (l) => (
        <NumberInput value={l.qty} min={1} label={`Quantity of ${l.sku}`} onCommit={(n) => setDrafts((prev) => prev.map((d) => (d.sku === l.sku ? { ...d, qty: n } : d)))} />
      ),
    },
    { key: "price", header: "Unit price", align: "right", cell: (l) => formatMoney(l.unitPrice), sortValue: (l) => l.unitPrice },
    { key: "total", header: "Line total", align: "right", cell: (l) => <strong>{formatMoney(l.qty * l.unitPrice)}</strong>, sortValue: (l) => l.qty * l.unitPrice },
    {
      key: "remove",
      header: "Remove",
      cell: (l) => (
        <Button size="sm" variant="secondary" aria-label={`Remove ${l.sku}`} onClick={() => setDrafts((prev) => prev.filter((d) => d.sku !== l.sku))}>
          Remove
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="New purchase order"
        code="SUP05"
        description="Prices come from the supplier's contract. To order, a supplier must be active and have a current contract with agreed prices. Save a draft to finish later, or issue the order now."
      />

      <Notice tone="danger">{error}</Notice>

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr] xl:items-start">
        <Panel title="Order details and items" titleId="po-builder">
          <div className="mt-4 space-y-4">
            <Field label="PO number" htmlFor="po-number" hint="Assigned automatically when the order is saved.">
              <ReadOnlyInput id="po-number" value={nextPo} />
            </Field>
            <Field label="Supplier" htmlFor="po-supplier">
              <Select
                id="po-supplier"
                value={supplierId}
                options={supplierOptions}
                onChange={(id) => {
                  setSupplierId(id);
                  setDrafts([]);
                  setSku("");
                  setExpectedOverride(null);
                }}
              />
            </Field>
            {(blocker || !supplier) && (
              <p className="text-sm text-ink-muted">
                {supplier ? `You cannot order from ${supplier.name}: ${blocker}. ` : "Add a supplier before creating an order. "}
                <Link
                  href={!supplier ? ROUTES.supplier.suppliers : blocker === "no contract" || blocker === "contract expired" || blocker === "contract not started" ? ROUTES.supplier.contracts : ROUTES.supplier.supplier(supplier.id)}
                  className="text-accent hover:underline"
                >
                  Fix this
                </Link>
              </p>
            )}
            <Field label="Order date" htmlFor="po-date">
              <Input id="po-date" type="date" max={TODAY} value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
            </Field>
            <Field label="Expected delivery date" htmlFor="po-expected" hint={supplier ? `Suggested from the supplier's ${supplier.leadTimeDays}-day delivery time.` : undefined}>
              <Input id="po-expected" type="date" min={orderDate || undefined} value={expectedOn} onChange={(e) => setExpectedOverride(e.target.value)} />
            </Field>
            <hr className="border-line" />
            <Field label="Item" htmlFor="po-item">
              <Select id="po-item" value={chosenSku} options={productOptions} onChange={setSku} />
            </Field>
            <Field label="Quantity" htmlFor="po-qty">
              <Input id="po-qty" type="number" inputMode="numeric" min={1} step={1} value={qty} onChange={(e) => setQty(e.target.value)} className="tabular-nums" />
            </Field>
            <Button variant="secondary" onClick={addLine}>Add to order</Button>
          </div>
        </Panel>

        <div>
          <DataTable caption="Purchase order items" columns={columns} rows={lines} rowKey={(l) => l.sku} empty="No items yet. Add one on the left." />
          <Panel className="mt-4">
            <DescriptionList
              items={[
                ["Supplier", supplier ? `${supplier.name} (${supplier.id})` : "-"],
                ["Payment terms", contract ? `${contract.paymentTermsDays} days (contract ${contract.contractNumber})` : "-"],
                ["Status on save", "Draft or Issued"],
                ["Total amount", <strong key="t">{formatMoney(total)}</strong>],
              ]}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => save(false)} disabled={!canOrder}>Issue purchase order</Button>
              <Button variant="secondary" onClick={() => save(true)} disabled={!canOrder}>Save as draft</Button>
              <Button variant="secondary" onClick={() => router.push(ROUTES.supplier.orders)}>Cancel</Button>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
