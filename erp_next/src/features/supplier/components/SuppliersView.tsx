"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CONTRACT_STATUS_META, PERFORMANCE_TARGETS, ROUTES, SUPPLIER_FILTERS, SUPPLIER_STATUS_META } from "@/common/const";
import type { Column, Supplier, SupplierFilter } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/date";
import { useSupplier } from "../SupplierProvider";
import { contactName, contractStatus, currentContract, supplierMetrics } from "../utils";
import { MetricBadge } from "./MetricBadge";
import { RatingText } from "./RatingText";
import { SupplierForm } from "./SupplierForm";
import { SupplierLink } from "./SupplierLink";

export function SuppliersView() {
  const router = useRouter();
  const { suppliers, contracts, deliveries, deleteSupplier } = useSupplier();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<SupplierFilter>("all");
  const [form, setForm] = useState<{ supplier?: Supplier } | null>(null);
  const [toDelete, setToDelete] = useState<Supplier | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        (status === "all" || s.status === status) &&
        (!q || [s.id, s.name, s.firstName, s.lastName, s.designation, s.email, s.category].some((v) => v.toLowerCase().includes(q))),
    );
  }, [suppliers, query, status]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    const error = await deleteSupplier(toDelete.id);
    setNotice(error ? { tone: "danger", text: error } : { tone: "success", text: `${toDelete.name} was deleted.` });
    setToDelete(null);
  };

  const columns: Column<Supplier>[] = [
    { key: "id", header: "ID", cell: (s) => s.id, sortValue: (s) => s.id },
    { key: "name", header: "Company", cell: (s) => <SupplierLink id={s.id} showContact />, sortValue: (s) => s.name },
    { key: "designation", header: "Designation", cell: (s) => s.designation, sortValue: (s) => s.designation },
    { key: "category", header: "Category", cell: (s) => s.category, sortValue: (s) => s.category },
    { key: "status", header: "Status", cell: (s) => <StatusBadge meta={SUPPLIER_STATUS_META[s.status]} />, sortValue: (s) => s.status },
    { key: "rating", header: "Rating", cell: (s) => <RatingText value={s.rating} />, sortValue: (s) => s.rating },
    {
      key: "contract",
      header: "Contract",
      cell: (s) => {
        const c = currentContract(s.id, contracts);
        return c ? <StatusBadge meta={CONTRACT_STATUS_META[contractStatus(c)]} /> : <span className="text-ink-muted">No contract</span>;
      },
    },
    { key: "lead", header: "Delivery time", align: "right", cell: (s) => `${s.leadTimeDays} days`, sortValue: (s) => s.leadTimeDays },
    { key: "ontime", header: "On-time", cell: (s) => <MetricBadge value={supplierMetrics(s.id, deliveries).onTimePct} target={PERFORMANCE_TARGETS.onTimePct} /> },
    { key: "created", header: "Created", cell: (s) => formatDate(s.createdAt), sortValue: (s) => s.createdAt },
    {
      key: "actions",
      header: "Actions",
      cell: (s) => (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" aria-label={`Edit ${s.name}`} onClick={() => { setNotice(null); setForm({ supplier: s }); }}>
            Edit
          </Button>
          <Button size="sm" variant="danger" aria-label={`Delete ${s.name}`} onClick={() => setToDelete(s)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const expiring = suppliers.filter((s) => {
    const c = currentContract(s.id, contracts);
    return c && contractStatus(c) !== "active";
  }).length;

  return (
    <>
      <PageHeader
        title="Suppliers"
        code="SUP01"
        description="One profile per supplier: contact details, contract and prices, orders and performance."
        actions={!form && <Button onClick={() => { setNotice(null); setForm({}); }}>New supplier</Button>}
      />

      <StatGrid columns={3}>
        <StatTile label="Suppliers" value={suppliers.length} />
        <StatTile label="Active" value={suppliers.filter((s) => s.status === "active").length} />
        <StatTile label="Contracts expiring or expired" value={expiring} tone={expiring ? "warning" : undefined} />
      </StatGrid>

      <Notice tone={notice?.tone}>{notice?.text}</Notice>

      {form && (
        <SupplierForm
          key={form.supplier?.id ?? "new"}
          supplier={form.supplier}
          onCancel={() => setForm(null)}
          onSaved={(id, message) => {
            setForm(null);
            if (form.supplier) setNotice({ tone: "success", text: message });
            else router.push(ROUTES.supplier.supplier(id));
          }}
        />
      )}

      <FilterBar>
        <SearchInput id="sup-search" label="Search suppliers" value={query} onChange={setQuery} placeholder="Search company, contact or category" />
        <Select variant="filter" id="sup-status-filter" label="Status" value={status} onChange={setStatus} options={SUPPLIER_FILTERS} />
      </FilterBar>

      <DataTable caption="Suppliers" columns={columns} rows={rows} rowKey={(s) => s.id} paginate empty="No suppliers match your search." />

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete supplier?"
        message={
          toDelete && (
            <>
              <strong>{toDelete.name}</strong> ({toDelete.id}, {contactName(toDelete)}) will be removed permanently. A supplier that still has contracts, orders, receipts, performance records or requisitions cannot be deleted.
            </>
          )
        }
        confirmLabel="Delete supplier"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
