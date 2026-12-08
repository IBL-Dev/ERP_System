"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PO_FILTERS, PO_STATUS_META, ROUTES } from "@/common/const";
import type { Column, PurchaseOrder, PurchaseOrderFilter } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { StatGrid } from "@/components/ui/StatGrid";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useInventory } from "@/features/inventory/InventoryProvider";
import { formatDate } from "@/lib/date";
import { formatMoney } from "@/lib/format";
import { useSupplier } from "../SupplierProvider";
import { isLate, poDisplayStatus, poTotal, poUnits } from "../utils";
import { SupplierLink } from "./SupplierLink";

export function PurchaseOrdersView() {
  const router = useRouter();
  const { orders, suppliersById } = useSupplier();
  const { itemsBySku, movements } = useInventory();
  const [filter, setFilter] = useState<PurchaseOrderFilter>("all");
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (filter === "all" || poDisplayStatus(o, movements) === filter) &&
        (!q || [o.id, o.supplierId, suppliersById[o.supplierId]?.name ?? ""].some((v) => v.toLowerCase().includes(q))),
    );
  }, [orders, movements, suppliersById, filter, query]);

  const open = orders.filter((o) => o.status === "issued");
  const late = orders.filter((o) => isLate(o, movements)).length;
  const arrived = orders.filter((o) => poDisplayStatus(o, movements) === "arrived").length;

  const columns: Column<PurchaseOrder>[] = [
    {
      key: "id",
      header: "PO number",
      cell: (o) => (
        <Link href={ROUTES.supplier.order(o.id)} className="font-medium text-accent hover:underline">
          {o.id}
        </Link>
      ),
      sortValue: (o) => o.id,
    },
    { key: "supplier", header: "Supplier", cell: (o) => <SupplierLink id={o.supplierId} />, sortValue: (o) => suppliersById[o.supplierId]?.name ?? o.supplierId },
    { key: "items", header: "Items", cell: (o) => o.lines.map((l) => itemsBySku[l.sku]?.name ?? l.sku).join(", ") || <span className="text-ink-muted">No items</span> },
    { key: "units", header: "Units", align: "right", cell: (o) => poUnits(o), sortValue: (o) => poUnits(o) },
    { key: "total", header: "Total amount", align: "right", cell: (o) => formatMoney(poTotal(o)), sortValue: (o) => poTotal(o) },
    { key: "created", header: "Order date", cell: (o) => formatDate(o.createdOn), sortValue: (o) => o.createdOn },
    {
      key: "expected",
      header: "Expected delivery",
      cell: (o) => (
        <div>
          <p>{formatDate(o.expectedOn)}</p>
          {isLate(o, movements) && <StatusBadge tone="danger">Late</StatusBadge>}
        </div>
      ),
      sortValue: (o) => o.expectedOn,
    },
    { key: "status", header: "Status", cell: (o) => <StatusBadge meta={PO_STATUS_META[poDisplayStatus(o, movements)]} />, sortValue: (o) => poDisplayStatus(o, movements) },
    {
      key: "actions",
      header: "Actions",
      cell: (o) => (
        <Button size="sm" variant="secondary" aria-label={`View ${o.id}`} onClick={() => router.push(ROUTES.supplier.order(o.id))}>
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Purchase orders"
        code="SUP05"
        description="Issuing an order at contract prices tells Inventory to expect the goods. Status follows the warehouse. Orders are cancelled, never deleted."
        actions={<Button onClick={() => router.push(ROUTES.supplier.newOrder)}>New purchase order</Button>}
      />

      <StatGrid>
        <StatTile label="Open orders" value={open.length} />
        <StatTile label="Open value" value={formatMoney(open.reduce((t, o) => t + poTotal(o), 0))} />
        <StatTile label="Late deliveries" value={late} tone={late ? "danger" : undefined} />
        <StatTile label="Arrived, create GRN" value={arrived} tone={arrived ? "warning" : undefined} />
      </StatGrid>

      <FilterBar>
        <SearchInput id="po-search" label="Search purchase orders" value={query} onChange={setQuery} placeholder="Search PO number or supplier" />
        <Select variant="filter" id="po-filter" label="Status" value={filter} onChange={setFilter} options={PO_FILTERS} />
      </FilterBar>

      <DataTable caption="Purchase orders" columns={columns} rows={rows} rowKey={(o) => o.id} paginate empty="No orders for this selection." />
    </>
  );
}
