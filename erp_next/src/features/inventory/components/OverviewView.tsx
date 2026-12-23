"use client";

import { PageHeader } from "@/components/ui/PageHeader";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { useApi } from "../useApi";

type Stats = { totalItems: number; totalQuantity: number; inTransit: number; lowStock: number; outOfStock: number; recent: { id: number; type: string; quantity: number; item: { name: string } }[] };

export function OverviewView() {
  const { data, error } = useApi<Stats>("/api/inventory/dashboard");
  return (
    <>
      <PageHeader title="Inventory overview" />
      {!data ? (
        <p role="status" className="text-sm">{error || "Loading…"}</p>
      ) : (
        <>
          <StatGrid columns={5}>
            <StatTile label="Items" value={data.totalItems} href="/inventory/stock" />
            <StatTile label="Available stock" value={data.totalQuantity} />
            <StatTile label="In transit" value={data.inTransit} href="/inventory/movements" />
            <StatTile label="Low stock" value={data.lowStock} tone="warning" />
            <StatTile label="Out of stock" value={data.outOfStock} tone="danger" />
          </StatGrid>
          <h2 className="mb-2 font-semibold">Recent stock movements</h2>
          {data.recent.length === 0 && <p className="text-sm text-ink-muted">No movements yet.</p>}
          <ul className="text-sm">
            {data.recent.map((t) => <li key={t.id}>{t.item.name}: {t.type === "in" ? "+" : "−"}{t.quantity}</li>)}
          </ul>
        </>
      )}
    </>
  );
}
