"use client";

import { useState } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { useApi } from "../useApi";

type Unit = { id: number; serialNo: string | null; batchNo: string | null; expiryDate: string | null; quantity: number; status: string; createdAt: string; item: { sku: string; name: string } };
const daysLeft = (date: string) => Math.ceil((Date.parse(date) - Date.now()) / 86_400_000);
const SOON = 30;

export function LifecycleView() {
  const { data, error } = useApi<Unit[]>("/api/inventory/goods-flow");
  const [query, setQuery] = useState("");
  const units = (data ?? []).filter((u) => u.serialNo || u.batchNo || u.expiryDate);
  const days = units.flatMap((u) => (u.expiryDate ? [daysLeft(u.expiryDate)] : []));
  const q = query.trim().toLowerCase();
  const rows = units.filter((u) => [u.serialNo, u.batchNo, u.item.sku, u.item.name].some((v) => v?.toLowerCase().includes(q)));

  return (
    <>
      <PageHeader title="Item lifecycle" code="INV02" description="Serial numbers, batches and expiry dates of received stock." />
      {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
      <StatGrid columns={3}>
        <StatTile label="Serial-tracked units" value={units.filter((u) => u.serialNo).length} />
        <StatTile label="Expiring in 30 days" value={days.filter((d) => d >= 0 && d <= SOON).length} tone="warning" />
        <StatTile label="Expired" value={days.filter((d) => d < 0).length} tone="danger" />
      </StatGrid>
      <SearchInput id="life-search" label="Search serial or batch numbers" value={query} onChange={setQuery} placeholder="Search serial, batch or item" />
      <DataTable
        caption="Serial numbers and expiry dates"
        paginate
        rows={rows}
        rowKey={(u) => String(u.id)}
        empty={data ? "No tracked stock yet." : "Loading…"}
        columns={[
          { key: "code", header: "Serial / batch", cell: (u) => u.serialNo ?? u.batchNo ?? "—" },
          { key: "item", header: "Item", cell: (u) => `${u.item.sku} · ${u.item.name}` },
          { key: "qty", header: "Received qty", align: "right", cell: (u) => u.quantity },
          { key: "received", header: "Recorded", cell: (u) => new Date(u.createdAt).toLocaleDateString() },
          { key: "expiry", header: "Expiry", cell: (u) => (u.expiryDate ? `${u.expiryDate} (${daysLeft(u.expiryDate) < 0 ? "expired" : `${daysLeft(u.expiryDate)} days left`})` : "No expiry") },
          { key: "status", header: "Status", cell: (u) => u.status.replace("_", " ") },
        ]}
      />
    </>
  );
}
