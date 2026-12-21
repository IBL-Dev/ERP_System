import type { ReactNode } from "react";
import { HrGate } from "@/features/hr/components/HrGate";

export default function HrLayout({ children }: { children: ReactNode }) {
  return <HrGate>{children}</HrGate>;
}
