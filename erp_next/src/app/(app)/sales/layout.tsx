"use client";

import { useEffect, type ReactNode } from "react";
import { Notice } from "@/components/ui/Notice";
import { useSales } from "@/features/sales/SalesProvider";

/** Loading and error states shared by every Sales screen. */
export default function SalesLayout({ children }: { children: ReactNode }) {
  const { loading, error, refresh } = useSales();
  // Runs each time Sales is opened, so new products and stock from Inventory show up.
  // refresh is stable, and failures are reported through `error`.
  useEffect(() => {
    if (!loading) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (loading) {
    return (
      <p role="status" className="text-sm text-ink-muted">
        Loading sales data…
      </p>
    );
  }
  return (
    <>
      <Notice tone="danger">{error}</Notice>
      {children}
    </>
  );
}
