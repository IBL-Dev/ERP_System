"use client";

import Link from "next/link";
import { useState } from "react";
import { PO_STATUS_META, ROUTES } from "@/common/const";
import type { Column, PoLine } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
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
import { formatDate } from "@/lib/date";
import { formatMoney } from "@/lib/format";
import { TODAY } from "../today";
import { useSupplier } from "../SupplierProvider";
import { activeGrn, contractStatus, currentContract, isLate, poDisplayStatus, poTotal } from "../utils";
import { SupplierLink } from "./SupplierLink";

type Banner = { tone: "success" | "danger"; text: string };

const NEXT_STEP = {
  draft: "Review the items, then issue the order. Nothing is sent to Inventory until it is issued.",
  "on-the-way": "Waiting for the goods to arrive in the warehouse.",
  arrived: "The goods are in the warehouse. Create a goods receipt (GRN) to confirm them.",
  received: "The goods receipt is confirmed. The order closes when Finance pays the supplier.",
  closed: "The supplier has been paid. Nothing more to do.",
  cancelled: "This order was cancelled and is kept on record.",
} as const;

export function PurchaseOrderDetailView({ id }: { id: string }) {
  const {
    ordersById,
    contracts,
    receipts,
    paymentNotes,
    suppliersById,
    updateOrderDetails,
    addOrderLine,
    updateOrderLine,
    removeOrderLine,
    issueOrder,
    cancelOrder,
  } = useSupplier();
  const { itemsBySku, movements } = useSupplier();

  const [notice, setNotice] = useState<Banner | null>(null);
  const [editingDates, setEditingDates] = useState(false);
  const [orderDate, setOrderDate] = useState("");
  const [expectedOn, setExpectedOn] = useState("");
  const [sku, setSku] = useState("");
  const [qty, setQty] = useState("1");
  const [lineToRemove, setLineToRemove] = useState<PoLine | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const po = ordersById[id];
  if (!po) {
    return (
      <>
        <PageHeader title="Purchase order not found" />
        <p className="text-sm">
          There is no purchase order {id}. <Link href={ROUTES.supplier.orders} className="text-accent hover:underline">Back to purchase orders</Link>
        </p>
      </>
    );
  }

  const supplier = suppliersById[po.supplierId];
  const status = poDisplayStatus(po, movements);
  const isDraft = po.status === "draft";
  const grn = activeGrn(po.id, receipts);
  const note = po.paymentNoteId ? paymentNotes.find((n) => n.id === po.paymentNoteId) : undefined;
  const contract = currentContract(po.supplierId, contracts);
  const priceable = contract && contractStatus(contract) !== "expired" ? Object.keys(contract.prices) : [];
  const chosenSku = priceable.includes(sku) ? sku : (priceable[0] ?? "");
  const canCancel = po.status === "draft" || (po.status === "issued" && status === "on-the-way");

  const report = (error: string | null, success?: string) => setNotice(error ? { tone: "danger", text: error } : success ? { tone: "success", text: success } : null);

  const saveDates = async () => {
    const error = await updateOrderDetails(po.id, { orderDate, expectedOn });
    report(error, "The order dates were updated.");
    if (!error) setEditingDates(false);
  };

  const addLine = async () => {
    const n = Number(qty);
    const error = await addOrderLine(po.id, chosenSku, n);
    report(error, `${chosenSku} was added to the order.`);
    if (!error) setQty("1");
  };

  const issue = async () => report(await issueOrder(po.id), `${po.id} was issued. Inventory has been told to expect the goods.`);

  const confirmCancel = async () => {
    setConfirmingCancel(false);
    report(await cancelOrder(po.id), `${po.id} was cancelled.`);
  };

  const confirmRemove = async () => {
    if (!lineToRemove) return;
    report(await removeOrderLine(po.id, lineToRemove.id), `${lineToRemove.sku} was removed from the order.`);
    setLineToRemove(null);
  };

  const columns: Column<PoLine>[] = [
    { key: "id", header: "Order item ID", cell: (l) => l.id, sortValue: (l) => l.id },
    { key: "sku", header: "Product ID", cell: (l) => l.sku, sortValue: (l) => l.sku },
    { key: "name", header: "Product name", cell: (l) => <span className="font-medium">{itemsBySku[l.sku]?.name ?? l.sku}</span>, sortValue: (l) => itemsBySku[l.sku]?.name ?? l.sku },
    {
      key: "qty",
      header: "Qty",
      align: "right",
      cell: (l) =>
        isDraft ? (
          <NumberInput value={l.qty} min={1} label={`Quantity of ${l.sku}`} onCommit={async (n) => report(await updateOrderLine(po.id, l.id, n))} />
        ) : (
          l.qty
        ),
      sortValue: (l) => l.qty,
    },
    { key: "price", header: "Unit price", align: "right", cell: (l) => formatMoney(l.unitPrice), sortValue: (l) => l.unitPrice },
    { key: "total", header: "Line total", align: "right", cell: (l) => <strong>{formatMoney(l.qty * l.unitPrice)}</strong>, sortValue: (l) => l.qty * l.unitPrice },
    ...(isDraft
      ? [
          {
            key: "remove",
            header: "Remove",
            cell: (l: PoLine) => (
              <Button size="sm" variant="danger" aria-label={`Remove ${l.sku}`} onClick={() => setLineToRemove(l)}>
                Remove
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title={po.id}
        code="SUP05"
        description={supplier ? `Purchase order for ${supplier.name}` : "Purchase order"}
        actions={
          <>
            <StatusBadge meta={PO_STATUS_META[status]} />
            {isDraft && !editingDates && (
              <Button variant="secondary" onClick={() => { setOrderDate(po.createdOn); setExpectedOn(po.expectedOn); setEditingDates(true); }}>
                Edit dates
              </Button>
            )}
            {isDraft && <Button onClick={issue} disabled={po.lines.length === 0}>Issue order</Button>}
            {canCancel && <Button variant="danger" onClick={() => setConfirmingCancel(true)}>Cancel order</Button>}
            <Link href={ROUTES.supplier.orders} className="text-sm text-accent hover:underline">All orders</Link>
          </>
        }
      />

      <Notice tone={notice?.tone}>{notice?.text}</Notice>
      <p className="mb-4 text-sm text-ink-muted">{NEXT_STEP[status]}</p>

      {editingDates && (
        <Panel title="Order dates" titleId="po-dates" className="mb-6">
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Order date" htmlFor="po-edit-date">
              <Input id="po-edit-date" type="date" max={TODAY} value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
            </Field>
            <Field label="Expected delivery date" htmlFor="po-edit-expected">
              <Input id="po-edit-expected" type="date" min={orderDate || undefined} value={expectedOn} onChange={(e) => setExpectedOn(e.target.value)} />
            </Field>
          </div>
          <div className="mt-4 flex gap-2">
            <Button onClick={saveDates}>Save dates</Button>
            <Button variant="secondary" onClick={() => setEditingDates(false)}>Cancel</Button>
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Order details" titleId="po-details">
          <div className="mt-3">
            <DescriptionList
              items={[
                ["PO number", po.id],
                ["Supplier", supplier ? <SupplierLink key="s" id={supplier.id} /> : po.supplierId],
                ["Supplier ID", po.supplierId],
                ["Order date", formatDate(po.createdOn)],
                [
                  "Expected delivery",
                  <span key="e" className="inline-flex items-center gap-2">
                    {formatDate(po.expectedOn)}
                    {isLate(po, movements) && <StatusBadge tone="danger">Late</StatusBadge>}
                  </span>,
                ],
                ["Status", <StatusBadge key="st" meta={PO_STATUS_META[status]} />],
                ["Total amount", <strong key="t">{formatMoney(poTotal(po))}</strong>],
                ["Requisition", po.requisitionId ?? "-"],
              ]}
            />
          </div>
        </Panel>

        <Panel title="Receipt and payment" titleId="po-receipt">
          <div className="mt-3">
            <DescriptionList
              items={[
                [
                  "Goods receipt",
                  grn ? (
                    <Link key="g" href={ROUTES.supplier.receipt(grn.id)} className="text-accent hover:underline">
                      {grn.grnNumber}
                    </Link>
                  ) : status === "arrived" ? (
                    <Link key="g" href={ROUTES.supplier.receipts} className="text-accent hover:underline">
                      Create GRN
                    </Link>
                  ) : (
                    "-"
                  ),
                ],
                ["Payment note", note ? `${note.id} (${note.status === "paid" ? "paid" : "sent to Finance"})` : "-"],
                ["Payment due", note ? formatDate(note.dueOn) : "-"],
              ]}
            />
          </div>
        </Panel>
      </div>

      <section aria-labelledby="po-items" className="mt-6">
        <h2 id="po-items" className="mb-3 font-semibold">Order items</h2>
        <div className={isDraft ? "grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start" : ""}>
          <DataTable caption="Purchase order items" columns={columns} rows={po.lines} rowKey={(l) => l.id} empty="No items on this order yet." />
          {isDraft && (
            <Panel title="Add an item" titleId="po-add-item">
              <div className="mt-3 space-y-3">
                <Field label="Item" htmlFor="po-add-sku" hint="Priced from the supplier's current contract.">
                  <Select
                    id="po-add-sku"
                    value={chosenSku}
                    options={priceable.map((k) => ({ value: k, label: `${k} – ${itemsBySku[k]?.name ?? k} (${formatMoney(contract!.prices[k])})` }))}
                    onChange={setSku}
                  />
                </Field>
                <Field label="Quantity" htmlFor="po-add-qty">
                  <Input id="po-add-qty" type="number" inputMode="numeric" min={1} step={1} value={qty} onChange={(e) => setQty(e.target.value)} className="tabular-nums" />
                </Field>
                <Button size="sm" onClick={addLine} disabled={priceable.length === 0}>Add item</Button>
              </div>
            </Panel>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={confirmingCancel}
        title="Cancel purchase order?"
        message={
          <>
            <strong>{po.id}</strong> will be marked as cancelled and kept on record.
            {po.status === "issued" && " Inventory will no longer expect these goods."} A cancelled order cannot be reopened.
          </>
        }
        confirmLabel="Cancel order"
        onConfirm={confirmCancel}
        onCancel={() => setConfirmingCancel(false)}
      />
      <ConfirmDialog
        open={lineToRemove !== null}
        title="Remove item?"
        message={lineToRemove && <>{itemsBySku[lineToRemove.sku]?.name ?? lineToRemove.sku} ({lineToRemove.id}) will be removed from {po.id}.</>}
        confirmLabel="Remove item"
        onConfirm={confirmRemove}
        onCancel={() => setLineToRemove(null)}
      />
    </>
  );
}
