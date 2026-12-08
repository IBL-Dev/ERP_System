"use client";

import Link from "next/link";
import { useState } from "react";
import { FINANCE_TEAM, GRN_STATUS_META, PO_STATUS_META, PRICE_TOLERANCE_PCT, ROUTES, WAREHOUSES } from "@/common/const";
import type { Column, PoLine } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable } from "@/components/ui/DataTable";
import { DescriptionList } from "@/components/ui/DescriptionList";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Panel } from "@/components/ui/Panel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useHr } from "@/features/hr/HrProvider";
import { useInventory } from "@/features/inventory/InventoryProvider";
import { formatDate } from "@/lib/date";
import { formatMoney } from "@/lib/format";
import { useSupplier } from "../SupplierProvider";
import { invoiceVariance, poDisplayStatus, poTotal, poUnits } from "../utils";
import { ReceiptForm } from "./ReceiptForm";
import { SupplierLink } from "./SupplierLink";

type Banner = { tone: "success" | "danger"; text: string };

export function GoodsReceiptDetailView({ id }: { id: string }) {
  const { receiptsById, ordersById, suppliersById, paymentNotes, confirmReceipt, voidReceipt } = useSupplier();
  const { itemsBySku, movements } = useInventory();
  const { employeesById } = useHr();

  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<Banner | null>(null);

  const grn = receiptsById[id];
  if (!grn) {
    return (
      <>
        <PageHeader title="Goods receipt not found" />
        <p className="text-sm">
          There is no goods receipt {id}. <Link href={ROUTES.supplier.receipts} className="text-accent hover:underline">Back to goods receipts</Link>
        </p>
      </>
    );
  }

  const po = ordersById[grn.poId];
  const supplier = suppliersById[grn.supplierId];
  const warehouse = WAREHOUSES.find((w) => w.id === grn.warehouseId);
  const person = employeesById[grn.receivedById];
  const note = po?.paymentNoteId ? paymentNotes.find((n) => n.id === po.paymentNoteId) : undefined;
  const variance = po ? invoiceVariance(po, grn.acceptedQty, grn.invoiceAmount) : null;
  const pending = grn.status === "pending";

  const doConfirm = () => {
    setConfirming(false);
    const error = confirmReceipt(grn.id);
    setNotice(error ? { tone: "danger", text: error } : { tone: "success", text: `${grn.grnNumber} confirmed. A payment note for ${formatMoney(grn.invoiceAmount)} was sent to ${FINANCE_TEAM}.` });
  };

  const doVoid = () => {
    const error = voidReceipt(grn.id, reason);
    if (error) return setNotice({ tone: "danger", text: error });
    setVoiding(false);
    setReason("");
    setNotice({ tone: "success", text: `${grn.grnNumber} was voided. The order can receive a new goods receipt.` });
  };

  const lineColumns: Column<PoLine>[] = [
    { key: "sku", header: "Product ID", cell: (l) => l.sku },
    { key: "name", header: "Product name", cell: (l) => itemsBySku[l.sku]?.name ?? l.sku },
    { key: "qty", header: "Ordered", align: "right", cell: (l) => l.qty },
    { key: "price", header: "Unit price", align: "right", cell: (l) => formatMoney(l.unitPrice) },
  ];

  return (
    <>
      <PageHeader
        title={grn.grnNumber}
        code="SUP07"
        description={`Goods receipt ${grn.id} for ${grn.poId}`}
        actions={
          <>
            <StatusBadge meta={GRN_STATUS_META[grn.status]} />
            {pending && !editing && (
              <Button variant="secondary" onClick={() => { setNotice(null); setEditing(true); }}>
                Edit
              </Button>
            )}
            {pending && <Button onClick={() => setConfirming(true)}>Confirm receipt</Button>}
            {pending && <Button variant="danger" onClick={() => { setNotice(null); setVoiding(true); }}>Void</Button>}
            <Link href={ROUTES.supplier.receipts} className="text-sm text-accent hover:underline">All receipts</Link>
          </>
        }
      />

      <Notice tone={notice?.tone}>{notice?.text}</Notice>

      {editing && (
        <ReceiptForm
          receipt={grn}
          onCancel={() => setEditing(false)}
          onSaved={(_id, message) => {
            setEditing(false);
            setNotice({ tone: "success", text: message });
          }}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Receipt details" titleId="grn-details">
          <div className="mt-3">
            <DescriptionList
              items={[
                ["Receipt ID", grn.id],
                ["GRN number", grn.grnNumber],
                ["Order ID", <Link key="o" href={ROUTES.supplier.order(grn.poId)} className="text-accent hover:underline">{grn.poId}</Link>],
                ["Supplier", supplier ? <SupplierLink key="s" id={supplier.id} /> : grn.supplierId],
                ["Supplier ID", grn.supplierId],
                ["Warehouse", warehouse ? `${warehouse.id} – ${warehouse.name}` : grn.warehouseId],
                ["Received date", formatDate(grn.receivedOn)],
                ["Received by", person ? `${person.id} – ${person.firstName} ${person.lastName}` : grn.receivedById],
                ["GRN status", <StatusBadge key="st" meta={GRN_STATUS_META[grn.status]} />],
                ...(grn.voidReason ? ([["Void reason", grn.voidReason]] as const) : []),
              ]}
            />
          </div>
        </Panel>

        <Panel title="Quantities and payment" titleId="grn-money">
          <div className="mt-3">
            <DescriptionList
              items={[
                ["Units accepted", po ? `${grn.acceptedQty} of ${poUnits(po)} ordered` : grn.acceptedQty],
                ["Invoice amount", formatMoney(grn.invoiceAmount)],
                ["Expected value", variance ? formatMoney(variance.expected) : "-"],
                [
                  "Price check",
                  variance?.pct == null ? (
                    "-"
                  ) : variance.pct > PRICE_TOLERANCE_PCT ? (
                    <StatusBadge key="p" tone="danger">{variance.pct.toFixed(1)}% above the contract price</StatusBadge>
                  ) : (
                    <StatusBadge key="p" tone="success">Matches the contract price</StatusBadge>
                  ),
                ],
                ["Order status", po ? <StatusBadge key="os" meta={PO_STATUS_META[poDisplayStatus(po, movements)]} /> : "-"],
                ["Payment note", note ? `${note.id} (${note.status === "paid" ? "paid" : "sent to Finance"})` : "-"],
                ["Order value", po ? formatMoney(poTotal(po)) : "-"],
              ]}
            />
          </div>
        </Panel>
      </div>

      {po && (
        <section aria-labelledby="grn-items" className="mt-6">
          <h2 id="grn-items" className="mb-3 font-semibold">Items on the order</h2>
          <DataTable caption="Items on the purchase order" columns={lineColumns} rows={po.lines} rowKey={(l) => l.id} />
        </section>
      )}

      <ConfirmDialog
        open={confirming}
        tone="primary"
        title="Confirm goods receipt?"
        message={
          <>
            Confirming <strong>{grn.grnNumber}</strong> records the delivery, closes receiving for {grn.poId} and sends a payment note for <strong>{formatMoney(grn.invoiceAmount)}</strong> to {FINANCE_TEAM}. A confirmed receipt can no longer be edited or voided here.
          </>
        }
        confirmLabel="Confirm receipt"
        onConfirm={doConfirm}
        onCancel={() => setConfirming(false)}
      />
      <ConfirmDialog
        open={voiding}
        title="Void goods receipt?"
        message={
          <>
            <strong>{grn.grnNumber}</strong> will be kept on record as voided, and {grn.poId} can receive a new goods receipt. Nothing is sent to {FINANCE_TEAM}.
          </>
        }
        confirmLabel="Void receipt"
        confirmDisabled={reason.trim() === ""}
        onConfirm={doVoid}
        onCancel={() => { setVoiding(false); setReason(""); }}
      >
        <Field label="Reason" htmlFor="grn-void-reason">
          <Input id="grn-void-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </>
  );
}
