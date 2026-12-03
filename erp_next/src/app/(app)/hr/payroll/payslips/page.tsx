import type { Metadata } from "next";
import { PayslipsView } from "@/features/hr/components/PayslipsView";

export const metadata: Metadata = { title: "Payslips" };

export default function Page() {
  return <PayslipsView />;
}
