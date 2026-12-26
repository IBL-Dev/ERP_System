"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useSupplier } from "../SupplierProvider";

/** Loading and error states shared by every Supplier page. */
export function SupplierGate({ children }: { children: ReactNode }) {
  const { status, loadError, actionError, reload } = useSupplier();

  if (status === "loading") {
    return (
      <p role="status" className="p-6 text-sm text-ink-muted">
        Loading supplier data…
      </p>
    );
  }

  const message = loadError ?? actionError;
  return (
    <>
      {message && (
        <div role="alert" className="m-4 flex flex-wrap items-center gap-3 text-sm">
          <span>{message}</span>
          <Button size="sm" variant="secondary" onClick={() => void reload()}>
            Retry
          </Button>
        </div>
      )}
      {status === "ready" && children}
    </>
  );
}
