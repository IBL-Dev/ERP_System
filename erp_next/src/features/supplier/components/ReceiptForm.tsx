"use client";

import { useState, type FormEvent } from "react";
import { DEMO_TODAY, GRN_STATUS_META, PANEL_CLASS, PRICE_TOLERANCE_PCT, WAREHOUSES } from "@/common/const";
import type { GoodsReceipt } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { ReadOnlyInput } from "@/components/ui/ReadOnlyInput";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useHr } from "@/features/hr/HrProvider";
import { useInventory } from "@/features/inventory/InventoryProvider";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { useSupplier } from "../SupplierProvider";
import { invoiceVariance, ordersAwaitingGrn, poTotal, poUnits } from "../utils";

type Props = {
  /** Omit to create a new goods receipt. */
  receipt?: GoodsReceipt;
  /** Order to preselect on a new receipt. */
  poId?: string;
  onSaved: (id: string, message: string) => void;
  onCancel: () => void;
};

/** Create and edit form for a goods receipt (GRN). Ids, numbers, supplier and status are system-controlled and read-only. */
export function ReceiptForm({ receipt, poId: initialPoId, onSaved, onCancel }: Props) {
  const { orders, receipts, ordersById, suppliersById, meId, createReceipt, updateReceipt } = useSupplier();
  const { movements } = useInventory();
  const { employees } = useHr();

  const eligible = receipt ? [] : ordersAwaitingGrn(orders, movements, receipts);
  const [poId, setPoId] = useState(receipt?.poId ?? initialPoId ?? "");
  const po = ordersById[poId];

  const [warehouseId, setWarehouseId] = useState(receipt?.warehouseId ?? WAREHOUSES[0].id);
  const [receivedOn, setReceivedOn] = useState<string>(receipt?.receivedOn ?? DEMO_TODAY);
  const [receivedById, setReceivedById] = useState(receipt?.receivedById ?? meId);
  const [accepted, setAccepted] = useState(receipt ? String(receipt.acceptedQty) : po ? String(poUnits(po)) : "");
  const [invoice, setInvoice] = useState(receipt ? String(receipt.invoiceAmount) : po ? String(poTotal(po)) : "");
  const [errors, setErrors] = useState<Partial<Record<"poId" | "receivedOn" | "accepted" | "invoice", string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const choosePo = (id: string) => {
    setPoId(id);
    const next = ordersById[id];
    setAccepted(next ? String(poUnits(next)) : "");
    setInvoice(next ? String(poTotal(next)) : "");
  };

  const ordered = po ? poUnits(po) : 0;
  const acceptedQty = Number(accepted);
  const invoiceAmount = Number(invoice);
  const validQty = accepted.trim() !== "" && Number.isInteger(acceptedQty) && acceptedQty >= 0 && acceptedQty <= ordered;
  const variance = po && validQty ? invoiceVariance(po, acceptedQty, invoiceAmount) : null;

  const poOptions = [
    { value: "", label: eligible.length ? "Select a purchase order" : "No orders are waiting for a receipt" },
    ...eligible.map((o) => ({ value: o.id, label: `${o.id} – ${suppliersById[o.supplierId]?.name ?? o.supplierId}` })),
  ];
  const warehouseOptions = WAREHOUSES.map((w) => ({ value: w.id, label: `${w.id} – ${w.name}` }));
  const people = employees.filter((e) => e.status !== "terminated" || e.id === receivedById);
  const personOptions = people.map((e) => ({ value: e.id, label: `${e.id} – ${e.firstName} ${e.lastName}` }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!po) found.poId = "Choose the purchase order.";
    if (!receivedOn) found.receivedOn = "Enter the received date.";
    else if (receivedOn > DEMO_TODAY) found.receivedOn = "The received date cannot be in the future.";
    else if (po && receivedOn < po.createdOn) found.receivedOn = "The goods cannot be received before the order date.";
    if (po && !validQty) found.accepted = `Accepted units must be a whole number from 0 to ${ordered}.`;
    if (!Number.isFinite(invoiceAmount) || invoiceAmount <= 0) found.invoice = "Enter the supplier invoice amount.";
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length || !po) return;

    const input = { poId: po.id, warehouseId, receivedOn, receivedById, acceptedQty, invoiceAmount };
    if (receipt) {
      const error = updateReceipt(receipt.id, input);
      if (error) return setFormError(error);
      onSaved(receipt.id, `${receipt.grnNumber} was updated.`);
    } else {
      const result = createReceipt(input);
      if (!result.ok) return setFormError(result.reason);
      onSaved(result.id, "The goods receipt was created. Confirm it to send the payment note to Finance.");
    }
  };

  return (
    <form onSubmit={submit} noValidate className={cn(PANEL_CLASS, "mb-6")}>
      <h2 className="font-semibold">{receipt ? `Edit ${receipt.grnNumber}` : "New goods receipt"}</h2>
      <div className="mt-3">
        <Notice tone="danger">{formError}</Notice>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Field label="Receipt ID" htmlFor="grn-id">
          <ReadOnlyInput id="grn-id" value={receipt?.id ?? "Generated when saved"} />
        </Field>
        <Field label="GRN number" htmlFor="grn-number">
          <ReadOnlyInput id="grn-number" value={receipt?.grnNumber ?? "Generated when saved"} />
        </Field>
        <Field label="GRN status" htmlFor="grn-status">
          <ReadOnlyInput id="grn-status" value={GRN_STATUS_META[receipt?.status ?? "pending"].label} />
        </Field>
        <Field label="Order ID" htmlFor="grn-po" error={errors.poId} hint={receipt ? "The order cannot be changed." : "Only orders whose goods have arrived are listed."}>
          <Select id="grn-po" value={poId} options={receipt ? [{ value: receipt.poId, label: receipt.poId }] : poOptions} disabled={Boolean(receipt)} onChange={choosePo} />
        </Field>
        <Field label="Supplier ID and name" htmlFor="grn-supplier" hint="Taken from the order.">
          <ReadOnlyInput id="grn-supplier" value={po ? `${po.supplierId} – ${suppliersById[po.supplierId]?.name ?? ""}` : "Choose an order"} />
        </Field>
        <Field label="Warehouse" htmlFor="grn-warehouse">
          <Select id="grn-warehouse" value={warehouseId} options={warehouseOptions} onChange={setWarehouseId} />
        </Field>
        <Field label="Received date" htmlFor="grn-date" error={errors.receivedOn}>
          <Input id="grn-date" type="date" max={DEMO_TODAY} value={receivedOn} onChange={(e) => setReceivedOn(e.target.value)} invalid={Boolean(errors.receivedOn)} />
        </Field>
        <Field label="Received by" htmlFor="grn-by">
          <Select id="grn-by" value={receivedById} options={personOptions} onChange={setReceivedById} />
        </Field>
        <div />
        <Field label="Units accepted" htmlFor="grn-accepted" error={errors.accepted} hint={po ? `Ordered: ${ordered}. Fewer than ordered lowers order accuracy.` : undefined}>
          <Input id="grn-accepted" type="number" min={0} max={ordered || undefined} step={1} value={accepted} onChange={(e) => setAccepted(e.target.value)} invalid={Boolean(errors.accepted)} className="tabular-nums" />
        </Field>
        <Field label="Supplier invoice amount" htmlFor="grn-invoice" error={errors.invoice} hint={variance ? `Expected ${formatMoney(variance.expected)} at contract prices.` : undefined}>
          <Input id="grn-invoice" type="number" min={0} step={0.01} value={invoice} onChange={(e) => setInvoice(e.target.value)} invalid={Boolean(errors.invoice)} className="tabular-nums" />
        </Field>
        <div aria-live="polite" className="self-end pb-2 text-sm">
          {variance?.pct == null ? null : variance.pct > PRICE_TOLERANCE_PCT ? (
            <StatusBadge tone="danger">Invoice is {variance.pct.toFixed(1)}% above the contract price</StatusBadge>
          ) : (
            <StatusBadge tone="success">Invoice matches the contract price</StatusBadge>
          )}
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit" disabled={!receipt && eligible.length === 0}>{receipt ? "Save changes" : "Create goods receipt"}</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
