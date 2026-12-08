"use client";

import { useState } from "react";
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from "@/common/const";
import type { Column } from "@/common/type";
import { cn } from "@/lib/cn";
import { Button } from "./Button";
import { Select } from "./Select";

type Props<T> = {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: string;
  /** Adds page-size choices (10, 50, 100, All) and Previous/Next under the table. */
  paginate?: boolean;
};

type Sort = { key: string; direction: "asc" | "desc" };

/** Compares numbers as numbers and everything else as natural text ("EMP-2" before "EMP-10"). */
const compare = (a: string | number, b: string | number) =>
  typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });

export function DataTable<T>({ caption, columns, rows, rowKey, empty = "No entries found.", paginate = false }: Props<T>) {
  const [sort, setSort] = useState<Sort | null>(null);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [page, setPage] = useState(0);

  const sortColumn = sort ? columns.find((c) => c.key === sort.key) : undefined;
  const sorted = (() => {
    if (!sort || !sortColumn?.sortValue) return rows;
    const value = sortColumn.sortValue;
    const factor = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => factor * compare(value(a), value(b)));
  })();

  const pages = paginate && pageSize > 0 ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const current = Math.min(page, pages - 1);
  const visible = paginate && pageSize > 0 ? sorted.slice(current * pageSize, (current + 1) * pageSize) : sorted;
  const from = sorted.length === 0 ? 0 : paginate && pageSize > 0 ? current * pageSize + 1 : 1;
  const to = paginate && pageSize > 0 ? Math.min(sorted.length, (current + 1) * pageSize) : sorted.length;

  const toggleSort = (key: string) => {
    setPage(0);
    setSort((prev) => (prev?.key === key ? (prev.direction === "asc" ? { key, direction: "desc" } : null) : { key, direction: "asc" }));
  };

  return (
    <div>
      <div className="overflow-x-auto rounded-md border border-line bg-panel">
        <table className="w-full min-w-max border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="bg-hover text-left">
              {columns.map((c) => {
                const active = sort?.key === c.key ? sort.direction : null;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (active === "asc" ? "ascending" : "descending") : c.sortValue ? "none" : undefined}
                    className={cn(
                      "whitespace-nowrap border-b border-line px-3 py-2 font-semibold",
                      c.align === "right" && "text-right",
                    )}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className="inline-flex items-center gap-1 font-semibold hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {c.header}
                        <span aria-hidden className="text-xs text-ink-muted">
                          {active === "asc" ? "▲" : active === "desc" ? "▼" : "↕"}
                        </span>
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-6 text-center text-ink-muted">
                  {empty}
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr key={rowKey(row)} className="border-b border-line last:border-b-0 hover:bg-hover">
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn("px-3 py-2 align-middle", c.align === "right" && "text-right tabular-nums")}
                    >
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {paginate && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p aria-live="polite" className="text-ink-muted">
            Showing {from} to {to} of {sorted.length}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span aria-hidden className="text-ink-muted">
                Rows per page
              </span>
              <Select
                variant="filter"
                controlSize="sm"
                id={`${caption.replace(/\s+/g, "-").toLowerCase()}-page-size`}
                label="Rows per page"
                value={String(pageSize)}
                options={PAGE_SIZE_OPTIONS}
                onChange={(v) => {
                  setPageSize(Number(v));
                  setPage(0);
                }}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={current === 0} onClick={() => setPage(current - 1)}>
                Previous
              </Button>
              <span className="tabular-nums">
                Page {current + 1} of {pages}
              </span>
              <Button size="sm" variant="secondary" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                Next
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
