"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CONTRACT_FILTERS, CONTRACT_STATUS_META, ROUTES } from "@/common/const";
import type { Column, ContractFilter, SupplierContract } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable } from "@/components/ui/DataTable";
import { DescriptionList } from "@/components/ui/DescriptionList";
import { FilterBar } from "@/components/ui/FilterBar";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/date";
import { useSupplier } from "../SupplierProvider";
import { contractStatus, formatFileSize, ordersUnderContract } from "../utils";
import { ContractForm } from "./ContractForm";
import { SupplierLink } from "./SupplierLink";

type Banner = { tone: "success" | "danger"; text: string };

export function ContractsView() {
  const { contracts, suppliersById, orders, renewContract, deleteContract } = useSupplier();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ContractFilter>("all");
  const [form, setForm] = useState<{ contract?: SupplierContract } | null>(null);
  const [viewing, setViewing] = useState<SupplierContract | null>(null);
  const [toDelete, setToDelete] = useState<SupplierContract | null>(null);
  const [notice, setNotice] = useState<Banner | null>(null);

  const count = (s: ReturnType<typeof contractStatus>) => contracts.filter((c) => contractStatus(c) === s).length;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contracts
      .filter(
        (c) =>
          (status === "all" || contractStatus(c) === status) &&
          (!q || [c.id, c.contractNumber, c.title, c.supplierId, suppliersById[c.supplierId]?.name ?? ""].some((v) => v.toLowerCase().includes(q))),
      )
      .sort((a, b) => a.end.localeCompare(b.end));
  }, [contracts, suppliersById, query, status]);

  const renew = async (c: SupplierContract) => {
    const error = await renewContract(c.id);
    setNotice(error ? { tone: "danger", text: error } : { tone: "success", text: `Contract ${c.contractNumber} was renewed for a year.` });
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const error = await deleteContract(toDelete.id);
    setNotice(error ? { tone: "danger", text: error } : { tone: "success", text: `Contract ${toDelete.contractNumber} was deleted.` });
    setToDelete(null);
  };

  const columns: Column<SupplierContract>[] = [
    { key: "id", header: "Contract ID", cell: (c) => c.id, sortValue: (c) => c.id },
    { key: "number", header: "Contract number", cell: (c) => <span className="font-medium">{c.contractNumber}</span>, sortValue: (c) => c.contractNumber },
    {
      key: "supplier",
      header: "Supplier",
      cell: (c) => (
        <div>
          <SupplierLink id={c.supplierId} />
          <p className="text-xs text-ink-muted">{c.supplierId}</p>
        </div>
      ),
      sortValue: (c) => suppliersById[c.supplierId]?.name ?? c.supplierId,
    },
    { key: "period", header: "Period", cell: (c) => `${formatDate(c.start)} to ${formatDate(c.end)}`, sortValue: (c) => c.end },
    { key: "terms", header: "Payment terms", align: "right", cell: (c) => `${c.paymentTermsDays} days`, sortValue: (c) => c.paymentTermsDays },
    { key: "file", header: "Document", cell: (c) => (c.file ? c.file.name : <span className="text-ink-muted">None</span>) },
    { key: "items", header: "Priced items", align: "right", cell: (c) => Object.keys(c.prices).length, sortValue: (c) => Object.keys(c.prices).length },
    { key: "status", header: "Status", cell: (c) => <StatusBadge meta={CONTRACT_STATUS_META[contractStatus(c)]} />, sortValue: (c) => contractStatus(c) },
    {
      key: "actions",
      header: "Actions",
      cell: (c) => (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" aria-label={`View ${c.contractNumber}`} onClick={() => setViewing(c)}>
            View
          </Button>
          <Button size="sm" variant="secondary" aria-label={`Edit ${c.contractNumber}`} onClick={() => { setNotice(null); setForm({ contract: c }); }}>
            Edit
          </Button>
          <Button size="sm" variant="secondary" aria-label={`Renew ${c.contractNumber} for a year`} onClick={() => renew(c)}>
            Renew
          </Button>
          <Button size="sm" variant="danger" aria-label={`Delete ${c.contractNumber}`} onClick={() => setToDelete(c)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const viewingSupplier = viewing ? suppliersById[viewing.supplierId] : undefined;

  return (
    <>
      <PageHeader
        title="Contracts"
        code="SUP02"
        description="Supplier agreements and their agreed prices. An expired contract can no longer be used for new orders."
        actions={!form && <Button onClick={() => { setNotice(null); setForm({}); }}>New contract</Button>}
      />

      <StatGrid columns={3}>
        <StatTile label="Active" value={count("active")} />
        <StatTile label="Expiring soon" value={count("expiring")} tone={count("expiring") ? "warning" : undefined} hint="Within 60 days" />
        <StatTile label="Expired" value={count("expired")} tone={count("expired") ? "danger" : undefined} />
      </StatGrid>

      <Notice tone={notice?.tone}>{notice?.text}</Notice>

      {form && (
        <ContractForm
          key={form.contract?.id ?? "new"}
          contract={form.contract}
          onCancel={() => setForm(null)}
          onSaved={(_id, message) => {
            setForm(null);
            setNotice({ tone: "success", text: message });
          }}
        />
      )}

      <FilterBar>
        <SearchInput id="con-search" label="Search contracts" value={query} onChange={setQuery} placeholder="Search number, supplier or title" />
        <Select variant="filter" id="con-status-filter" label="Status" value={status} onChange={setStatus} options={CONTRACT_FILTERS} />
      </FilterBar>

      <DataTable caption="Supplier contracts" columns={columns} rows={rows} rowKey={(c) => c.id} paginate empty="No contracts match your search." />

      <Modal
        open={viewing !== null}
        title={viewing ? `Contract ${viewing.contractNumber}` : "Contract"}
        onClose={() => setViewing(null)}
        footer={
          <Button variant="secondary" onClick={() => setViewing(null)}>
            Close
          </Button>
        }
      >
        {viewing && (
          <>
            <DescriptionList
              items={[
                ["Contract ID", viewing.id],
                ["Contract number", viewing.contractNumber],
                ["Supplier", viewingSupplier ? `${viewingSupplier.name} (${viewing.supplierId})` : viewing.supplierId],
                ["Agreement", viewing.title],
                ["Start date", formatDate(viewing.start)],
                ["End date", formatDate(viewing.end)],
                ["Status", <StatusBadge key="s" meta={CONTRACT_STATUS_META[contractStatus(viewing)]} />],
                ["Payment terms", `${viewing.paymentTermsDays} days`],
                ["Key terms", viewing.terms || "-"],
                ["Document", viewing.file ? `${viewing.file.name} (${formatFileSize(viewing.file.size)})` : "No file attached"],
                ["Priced items", Object.keys(viewing.prices).length],
                ["Purchase orders", ordersUnderContract(viewing, orders).length],
              ]}
            />
            <p className="mt-3 text-xs text-ink-muted">
              Agreed prices are managed on the{" "}
              <Link href={ROUTES.supplier.supplier(viewing.supplierId)} className="text-accent hover:underline">
                supplier page
              </Link>
              .
            </p>
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete contract?"
        message={
          toDelete && (
            <>
              Contract <strong>{toDelete.contractNumber}</strong> ({toDelete.id}) and its agreed prices will be removed permanently. A contract that purchase orders were placed under cannot be deleted.
            </>
          )
        }
        confirmLabel="Delete contract"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
