import type { ReactNode } from "react";
import { SupplierGate } from "@/features/supplier/components/SupplierGate";

export default function SupplierLayout({ children }: { children: ReactNode }) {
  return <SupplierGate>{children}</SupplierGate>;
}
