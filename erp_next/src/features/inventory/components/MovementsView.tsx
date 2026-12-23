"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiFetch } from "@/lib/api";
import { useApi } from "../useApi";

type Row = { id: number; quantity: number; status: "in_transit" | "received" | "available"; createdAt: string; updatedAt: string; item: { sku: string; name: string }; warehouse: { name: string } };
const LABEL = { in_transit: "In Transit", received: "Received", available: "Available" };
const NEXT = { in_transit: "received", received: "available", available: null } as const;
const date = (v: string) => new Date(v).toLocaleString();

export function MovementsView() {
  const { data, error, reload } = useApi<Row[]>("/api/inventory/goods-flow");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function advance(row: Row) {
    setBusy(true);
    try {
      await apiFetch(`/api/inventory/goods-flow/${row.id}/status`, { method: "PATCH", body: { status: NEXT[row.status] } });
      setMessage("Status updated.");
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Goods flow" description="Incoming stock counts once it is Available." />
      {(message || error) && <p role="status" className="mb-3 text-sm">{error || message}</p>}
      <DataTable
        caption="Goods flow"
        paginate
        rows={data ?? []}
        rowKey={(r) => String(r.id)}
        empty={data ? "No goods flow records." : "Loading…"}
        columns={[
          { key: "id", header: "ID", cell: (r) => r.id, sortValue: (r) => r.id },
          { key: "item", header: "Product", cell: (r) => `${r.item.sku} · ${r.item.name}` },
          { key: "place", header: "Warehouse", cell: (r) => r.warehouse.name },
          { key: "qty", header: "Quantity", align: "right", cell: (r) => r.quantity },
          { key: "status", header: "Status", cell: (r) => LABEL[r.status] },
          { key: "created", header: "Created", cell: (r) => date(r.createdAt) },
          { key: "updated", header: "Updated", cell: (r) => date(r.updatedAt) },
          { key: "act", header: "Action", cell: (r) => { const next = NEXT[r.status]; return next && <Button size="sm" disabled={busy} onClick={() => advance(r)}>Mark {LABEL[next]}</Button>; } },
        ]}
      />
    </>
  );
}
