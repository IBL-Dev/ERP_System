import type { Metadata } from "next";
import { OvertimeView } from "@/features/hr/components/OvertimeView";

export const metadata: Metadata = { title: "Overtime" };

export default function Page() {
  return <OvertimeView />;
}
