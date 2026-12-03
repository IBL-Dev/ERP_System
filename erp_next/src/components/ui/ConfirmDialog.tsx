"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";
import { Modal } from "./Modal";

type Props = {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** "danger" (default) for deletes, cancels and voids; "primary" for other irreversible steps. */
  tone?: "danger" | "primary";
  /** Extra content under the message, e.g. a reason field. */
  children?: ReactNode;
  confirmDisabled?: boolean;
};

/** Asks before a destructive or irreversible action. Cancel is the safe, default-looking choice. */
export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel, tone = "danger", children, confirmDisabled }: Props) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={tone} onClick={onConfirm} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <div>{message}</div>
        {children}
      </div>
    </Modal>
  );
}
