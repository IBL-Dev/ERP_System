"use client";

import { useMemo, useState } from "react";
import { LEVEL_META, STATUS_META, STOCK_LEVEL_FILTERS, STOCK_STATUSES } from "@/common/const";
import type { Column, StockItem, StockLevelFilter } from "@/common/type";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api";
import { StockActions, type Item } from "./StockActions";
import { useStockItems } from "../useStockItems";
import { stockLevel, sumStatus, totalQty } from "../utils";

const columns: Column<StockItem>[] = [
  { key: "sku", header: "SKU", cell: (i) => i.sku },
  {
    key: "name",
    header: "Item",
    cell: (i) => (
      <div>
        <p className="font-medium">{i.name}</p>
        <p className="text-xs text-ink-muted">Location {i.location}</p>
      </div>
    ),
  },
  ...STOCK_STATUSES.map<Column<StockItem>>((status) => ({
    key: status,
    header: STATUS_META[status].label,
    align: "right",
    cell: (i) => formatNumber(i.qty[status]),
  })),
  { key: "total", header: "Total", align: "right", cell: (i) => <strong>{formatNumber(totalQty(i))}</strong> },
  { key: "uom", header: "Unit", cell: (i) => i.uom },
  { key: "level", header: "Level", cell: (i) => <StatusBadge meta={LEVEL_META[stockLevel(i)]} /> },
];

export function StockLevelsView() {
  const { items, message, reload } = useStockItems();
  const [saved, setSaved] = useState("");
  const [editing, setEditing] = useState<Item | null>(null);

  async function remove(item: Item) {
    if (!window.confirm(`Delete ${item.name}?`)) return;
    try {
      await apiFetch(`/api/inventory/items/${item.id}`, { method: "DELETE" });
      setSaved("Item deleted.");
      reload();
    } catch (e) {
      setSaved((e as Error).message);
    }
  }

  const withActions: Column<StockItem>[] = [...columns, {
    key: "actions",
    header: "Actions",
    cell: (row) => (
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => setEditing(row as Item)}>Edit</Button>
        <Button size="sm" variant="danger" onClick={() => remove(row as Item)}>Delete</Button>
      </div>
    ),
  }];
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<StockLevelFilter>("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      const l = stockLevel(i);
      if (level === "alerts" && l === "ok") return false;
      if (level === "out" && l !== "out") return false;
      return !q || [i.sku, i.name, i.location].some((v) => v.toLowerCase().includes(q));
    });
  }, [items, query, level]);

  return (
    <>
      <PageHeader
        title="Stock levels"
        code="INV01"
        actions={<StockActions editing={editing} onClose={() => setEditing(null)} items={items} onSaved={(text) => { setSaved(text); reload(); }} />}
        description="Exact quantity of every item, split by status. Figures change as soon as a movement or count is posted."
      />

      {saved && <p role="status" className="mb-3 text-sm">{saved}</p>}

      <StatGrid>
        {STOCK_STATUSES.map((status) => (
          <StatTile key={status} label={STATUS_META[status].label} value={formatNumber(sumStatus(items, status))} hint="Units across all items" />
        ))}
      </StatGrid>

      <FilterBar>
        <SearchInput id="stock-search" label="Search items" value={query} onChange={setQuery} placeholder="Search SKU, item or location" />
        <Select variant="filter" id="stock-level" label="Stock level" value={level} onChange={setLevel} options={STOCK_LEVEL_FILTERS} />
      </FilterBar>

      <DataTable caption="Stock levels by item and status" columns={withActions} rows={rows} rowKey={(i) => i.sku} empty={message} />
    </>
  );
}
