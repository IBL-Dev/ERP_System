"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FINANCE_TEAM, GRN_FILTERS, GRN_STATUS_META, PAYMENT_NOTE_STATUS_META, PO_STATUS_META, ROUTES, WAREHOUSES } from "@/common/const";
import type { Column, GoodsReceipt, GrnFilter, PaymentNote, PurchaseOrder } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useHr } from "@/features/hr/HrProvider";
import { useInventory } from "@/features/inventory/InventoryProvider";
import { formatDate } from "@/lib/date";
import { formatMoney } from "@/lib/format";
import { useSupplier } from "../SupplierProvider";
import { isLate, noteDisplayStatus, poDisplayStatus, poUnits, ordersAwaitingGrn } from "../utils";
import { ReceiptForm } from "./ReceiptForm";
import { SupplierLink } from "./SupplierLink";

const warehouseName = (id: string) => WAREHOUSES.find((w) => w.id === id)?.name ?? id;

export function ReceiptsView() {
  const router = useRouter();
  const { orders, receipts, paymentNotes, suppliersById } = useSupplier();
  const { itemsBySku, movements } = useInventory();
  const { employeesById } = useHr();
  const [form, setForm] = useState<{ poId?: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<GrnFilter>("all");
  const [query, setQuery] = useState("");

  const awaiting = ordersAwaitingGrn(orders, movements, receipts);
  const onTheWay = orders.filter((o) => poDisplayStatus(o, movements) === "on-the-way");
  const pending = receipts.filter((r) => r.status === "pending");
  const open = paymentNotes.filter((n) => n.status === "sent");
  const overdue = paymentNotes.filter((n) => noteDisplayStatus(n) === "overdue");
  const personName = (id: string) => (employeesById[id] ? `${employeesById[id].firstName} ${employeesById[id].lastName}` : id);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return receipts.filter(
      (r) =>
        (filter === "all" || r.status === filter) &&
        (!q || [r.id, r.grnNumber, r.poId, r.supplierId, suppliersById[r.supplierId]?.name ?? ""].some((v) => v.toLowerCase().includes(q))),
    );
  }, [receipts, suppliersById, filter, query]);

  const receiptColumns: Column<GoodsReceipt>[] = [
    { key: "id", header: "Receipt ID", cell: (r) => r.id, sortValue: (r) => r.id },
    {
      key: "grn",
      header: "GRN number",
      cell: (r) => (
        <Link href={ROUTES.supplier.receipt(r.id)} className="font-medium text-accent hover:underline">
          {r.grnNumber}
        </Link>
      ),
      sortValue: (r) => r.grnNumber,
    },
    { key: "po", header: "Order ID", cell: (r) => <Link href={ROUTES.supplier.order(r.poId)} className="text-accent hover:underline">{r.poId}</Link>, sortValue: (r) => r.poId },
    {
      key: "supplier",
      header: "Supplier",
      cell: (r) => (
        <div>
          <SupplierLink id={r.supplierId} />
          <p className="text-xs text-ink-muted">{r.supplierId}</p>
        </div>
      ),
      sortValue: (r) => suppliersById[r.supplierId]?.name ?? r.supplierId,
    },
    { key: "warehouse", header: "Warehouse", cell: (r) => `${r.warehouseId} – ${warehouseName(r.warehouseId)}`, sortValue: (r) => r.warehouseId },
    { key: "date", header: "Received", cell: (r) => formatDate(r.receivedOn), sortValue: (r) => r.receivedOn },
    { key: "by", header: "Received by", cell: (r) => personName(r.receivedById), sortValue: (r) => personName(r.receivedById) },
    { key: "status", header: "Status", cell: (r) => <StatusBadge meta={GRN_STATUS_META[r.status]} />, sortValue: (r) => r.status },
    {
      key: "actions",
      header: "Actions",
      cell: (r) => (
        <Button size="sm" variant="secondary" aria-label={`View ${r.grnNumber}`} onClick={() => router.push(ROUTES.supplier.receipt(r.id))}>
          View
        </Button>
      ),
    },
  ];

  const awaitingColumns: Column<PurchaseOrder>[] = [
    { key: "id", header: "Order", cell: (o) => <Link href={ROUTES.supplier.order(o.id)} className="font-medium text-accent hover:underline">{o.id}</Link>, sortValue: (o) => o.id },
    { key: "supplier", header: "Supplier", cell: (o) => <SupplierLink id={o.supplierId} /> },
    { key: "items", header: "Items", cell: (o) => o.lines.map((l) => `${l.qty} × ${itemsBySku[l.sku]?.name ?? l.sku}`).join(", ") },
    { key: "units", header: "Ordered units", align: "right", cell: (o) => poUnits(o), sortValue: (o) => poUnits(o) },
    { key: "expected", header: "Expected", cell: (o) => formatDate(o.expectedOn), sortValue: (o) => o.expectedOn },
    {
      key: "action",
      header: "Action",
      cell: (o) => (
        <Button size="sm" aria-label={`Create goods receipt for ${o.id}`} onClick={() => { setNotice(null); setForm({ poId: o.id }); }}>
          Create GRN
        </Button>
      ),
    },
  ];

  const wayColumns: Column<PurchaseOrder>[] = [
    { key: "id", header: "Order", cell: (o) => <Link href={ROUTES.supplier.order(o.id)} className="font-medium text-accent hover:underline">{o.id}</Link>, sortValue: (o) => o.id },
    { key: "supplier", header: "Supplier", cell: (o) => <SupplierLink id={o.supplierId} /> },
    { key: "items", header: "Items", cell: (o) => o.lines.map((l) => `${l.qty} × ${itemsBySku[l.sku]?.name ?? l.sku}`).join(", ") },
    { key: "expected", header: "Expected", cell: (o) => formatDate(o.expectedOn), sortValue: (o) => o.expectedOn },
    {
      key: "status",
      header: "Status",
      cell: (o) => (isLate(o, movements) ? <StatusBadge tone="danger">Late</StatusBadge> : <StatusBadge meta={PO_STATUS_META["on-the-way"]} />),
    },
  ];

  const noteColumns: Column<PaymentNote>[] = [
    { key: "id", header: "Payment note", cell: (n) => <span className="font-medium">{n.id}</span>, sortValue: (n) => n.id },
    { key: "po", header: "Order", cell: (n) => n.poId, sortValue: (n) => n.poId },
    { key: "supplier", header: "Supplier", cell: (n) => <SupplierLink id={n.supplierId} /> },
    { key: "amount", header: "Amount", align: "right", cell: (n) => formatMoney(n.amount), sortValue: (n) => n.amount },
    { key: "sent", header: "Sent", cell: (n) => formatDate(n.sentOn), sortValue: (n) => n.sentOn },
    { key: "due", header: "Pay by", cell: (n) => formatDate(n.dueOn), sortValue: (n) => n.dueOn },
    { key: "status", header: "Status", cell: (n) => <StatusBadge meta={PAYMENT_NOTE_STATUS_META[noteDisplayStatus(n)]} />, sortValue: (n) => noteDisplayStatus(n) },
  ];

  return (
    <>
      <PageHeader
        title="Goods receipt and payment notes"
        code="SUP07"
        description={`When goods arrive in the warehouse, create a goods receipt (GRN) with what was accepted. Confirming it sends ${FINANCE_TEAM} a payment note for the supplier. Receipts are voided, never deleted.`}
        actions={
          <>
            {!form && <Button onClick={() => { setNotice(null); setForm({}); }}>New goods receipt</Button>}
            <Link href={ROUTES.inventory.movements} className="text-sm text-accent hover:underline">
              Receive goods in Inventory
            </Link>
          </>
        }
      />

      <StatGrid>
        <StatTile label="Arrived, create GRN" value={awaiting.length} tone={awaiting.length ? "warning" : undefined} />
        <StatTile label="GRNs pending confirmation" value={pending.length} tone={pending.length ? "warning" : undefined} />
        <StatTile label="Payment notes open" value={open.length} hint={formatMoney(open.reduce((t, n) => t + n.amount, 0))} />
        <StatTile label="Overdue to pay" value={overdue.length} tone={overdue.length ? "danger" : undefined} />
      </StatGrid>

      <Notice tone="success">{notice}</Notice>

      {form && (
        <ReceiptForm
          key={form.poId ?? "new"}
          poId={form.poId}
          onCancel={() => setForm(null)}
          onSaved={(id, message) => {
            setForm(null);
            setNotice(message);
            router.push(ROUTES.supplier.receipt(id));
          }}
        />
      )}

      <section aria-labelledby="arrived" className="mb-8">
        <h2 id="arrived" className="mb-3 font-semibold">Arrived in the warehouse, no GRN yet</h2>
        <DataTable
          caption="Orders waiting for a goods receipt"
          columns={awaitingColumns}
          rows={awaiting}
          rowKey={(o) => o.id}
          empty="Nothing is waiting. Orders appear here once Inventory marks the goods as received in Goods flow."
        />
      </section>

      <section aria-labelledby="grns" className="mb-8">
        <h2 id="grns" className="mb-3 font-semibold">Goods receipts</h2>
        <FilterBar>
          <SearchInput id="grn-search" label="Search goods receipts" value={query} onChange={setQuery} placeholder="Search GRN, order or supplier" />
          <Select variant="filter" id="grn-filter" label="Status" value={filter} onChange={setFilter} options={GRN_FILTERS} />
        </FilterBar>
        <DataTable caption="Goods receipts" columns={receiptColumns} rows={rows} rowKey={(r) => r.id} paginate empty="No goods receipts match your selection." />
      </section>

      <section aria-labelledby="way" className="mb-8">
        <h2 id="way" className="mb-3 font-semibold">On the way</h2>
        <DataTable caption="Orders on the way" columns={wayColumns} rows={onTheWay} rowKey={(o) => o.id} empty="No orders on the way." />
      </section>

      <section aria-labelledby="notes">
        <h2 id="notes" className="mb-3 font-semibold">Payment notes to {FINANCE_TEAM}</h2>
        <Notice>
          {FINANCE_TEAM} approves, schedules and pays these in{" "}
          <Link href={ROUTES.finance.payables} className="text-accent hover:underline">Finance, Accounts payable</Link>.
        </Notice>
        <DataTable caption="Supplier payment notes" columns={noteColumns} rows={paymentNotes} rowKey={(n) => n.id} paginate empty="No payment notes yet." />
      </section>
    </>
  );
}
