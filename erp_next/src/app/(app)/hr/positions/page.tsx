import type { Metadata } from "next";
import { PositionsView } from "@/features/hr/components/PositionsView";

export const metadata: Metadata = { title: "Job positions" };

export default function Page() {
  return <PositionsView />;
}
