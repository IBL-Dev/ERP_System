"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useHr } from "../HrProvider";

/**
 * Wraps every /hr page. Shows a short message while HR data is loading from the server, a retry
 * button when loading failed, and, above the page, the last problem from an action that has no form.
 */
export function HrGate({ children }: { children: ReactNode }) {
  const { status, loadError, reload, actionError, clearActionError } = useHr();

  if (status === "loading") {
    return (
      <p role="status" className="p-6 text-sm text-ink-muted">
        Loading HR data…
      </p>
    );
  }
  if (status === "error") {
    return (
      <div role="alert" className="p-6">
        <p className="text-sm">{loadError ?? "HR data could not be loaded."}</p>
        <Button className="mt-3" variant="secondary" onClick={() => void reload()}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <>
      {actionError ? (
        <div role="alert" className="mb-4 flex items-start justify-between gap-3 border-l-4 border-danger bg-panel px-3 py-2 text-sm">
          <p>{actionError}</p>
          <button type="button" onClick={clearActionError} className="shrink-0 text-xs text-accent hover:underline">
            Dismiss
          </button>
        </div>
      ) : null}
      {children}
    </>
  );
}
