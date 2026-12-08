import type { Metadata } from "next";
import { ShiftsView } from "@/features/hr/components/ShiftsView";

export const metadata: Metadata = { title: "Work shifts" };

export default function Page() {
  return <ShiftsView />;
}
